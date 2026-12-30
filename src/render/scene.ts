// SPDX-License-Identifier: MIT

import type { Doc } from "../core/document.ts";
import { layoutFigure } from "../core/layout.ts";
import type { Point, Rect } from "../core/layout.ts";
import { principles } from "../core/principles.ts";
import type { Workspace } from "../core/workspace.ts";
import { canvasContext, loadImage } from "./raster.ts";
import { verdictStyle } from "./stage.ts";
import { badgePlacer } from "./badges.ts";

type Drawing =
  | { kind: "rect"; box: Rect; fill: string; stroke?: string; dash?: readonly number[] }
  | { kind: "line"; points: readonly Point[]; color: string; dash: readonly number[] }
  | { kind: "text"; x: number; y: number; value: string; size: number; color: string; bold: boolean }
  | { kind: "image"; box: Rect; url: string; alt: string };

export type Scene = { width: number; height: number; items: Drawing[] };
const rowHeight = 18;
const cardWidth = 270;
const widthLimit = 560;
const start = 18;

function font(size: number, bold: boolean) {
  return `${bold ? "700" : "400"} ${size}px system-ui, sans-serif`;
}

function wrap(value: string, ctx: CanvasRenderingContext2D, width: number, size: number, bold: boolean) {
  ctx.font = font(size, bold);
  const lines: string[] = [];
  for (const paragraph of value.split(/\r\n|[\r\n]/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/u)) {
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const letter of Array.from(word)) {
        if (line && ctx.measureText(line + letter).width > width) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

function renderFigure(fig: Doc, label: string, offsetX: number): Scene {
  const ctx = canvasContext(document.createElement("canvas"));
  const dark = fig.style.theme === "dark";
  const bg = dark ? "#1a231f" : "#f8f7f1";
  const surface = dark ? "#26342d" : "#ffffff";
  const ink = dark ? "#f1f4ec" : "#1e2924";
  const muted = dark ? "#ccd6ce" : "#4e5d54";
  const scale = Math.min(1, widthLimit / Math.max(fig.image.width, fig.image.height));
  const imageSize = {
    width: Math.max(1, Math.round(fig.image.width * scale)),
    height: Math.max(1, Math.round(fig.image.height * scale)),
  };
  const descriptions = fig.marks.map(mark => {
    const principle = principles.find(item => item.id === mark.principle)?.name ?? "Custom principle";
    return [
      "What · " + mark.what,
      "Why · " + principle + " — " + mark.why,
      ...(mark.try ? ["Try · " + mark.try] : []),
      ...(mark.evidence ? ["Evidence · " + mark.evidence.value] : []),
    ].map(row => wrap(row, ctx, cardWidth - 26, 12, false));
  });
  const layout = layoutFigure(imageSize, fig.marks.map((mark, index) => ({
    id: mark.id,
    region: mark.region,
    cardHeight: 41 + descriptions[index].reduce((sum, lines) => sum + lines.length * rowHeight + 4, 0),
  })), fig.style.layout, cardWidth);
  const width = Math.max(310, Math.ceil(layout.width));
  const heading = wrap((label ? label + " · " : "") + fig.title, ctx, width - start * 2, 23, true);
  const alt = fig.image.alt ? wrap(fig.image.alt, ctx, width - start * 2, 12, false) : [];
  const shift = 28 + 26 * heading.length + 16 * alt.length;
  const height = Math.ceil(shift + layout.height + 28);
  const items: Drawing[] = [];
  const translate = <T extends Point>(point: T): T => ({ ...point, x: point.x + offsetX, y: point.y + shift });
  const text = (x: number, y: number, value: string, size: number, color = ink, bold = false) =>
    items.push({ kind: "text", x: x + offsetX, y, value, size, color, bold });

  items.push({ kind: "rect", box: { x: offsetX, y: 0, width, height }, fill: bg });
  heading.forEach((line, index) => text(start, 36 + index * 26, line, 23, ink, true));
  alt.forEach((line, index) => text(start, 26 + heading.length * 26 + index * 16, line, 12, muted));
  items.push({ kind: "rect", box: translate(layout.image), fill: surface });
  if (fig.image.dataUrl) {
    items.push({ kind: "image", box: translate(layout.image), url: fig.image.dataUrl, alt: fig.image.alt });
  } else {
    text(layout.image.x, layout.image.y + shift + 12, "Image not embedded", 10, muted);
  }

  const tones = dark ? { good: "#9bd3ae", bad: "#ffb1a4", depends: "#e0c3f4" } : null;
  for (const annotation of layout.marks) {
    const style = verdictStyle[fig.marks[annotation.number - 1].verdict];
    items.push({ kind: "line", points: annotation.leader.map(translate), color: style.color, dash: style.dash });
  }
  const placeBadge = badgePlacer(layout.image);
  for (const annotation of layout.marks) {
    const mark = fig.marks[annotation.number - 1];
    const style = verdictStyle[mark.verdict];
    const color = tones?.[mark.verdict] ?? style.color;
    const region = annotation.region;
    if (region.width || region.height) {
      items.push({ kind: "rect", box: translate(region), fill: "none", stroke: style.color, dash: style.dash });
    }
    const badgeWidth = Math.max(19, String(annotation.number).length * 9 + 9);
    const badge = placeBadge(region, badgeWidth, 20);
    if (!region.width && !region.height) {
      items.push({ kind: "rect", box: translate({ x: region.x - 2, y: region.y - 2, width: 4, height: 4 }), fill: style.color });
    }
    items.push({ kind: "rect", box: translate(badge), fill: style.color });
    text(badge.x + 4, badge.y + shift + 14, String(annotation.number), 12, "#fff", true);

    const { card } = annotation;
    items.push({ kind: "rect", box: translate(card), fill: surface });
    items.push({
      kind: "line", points: [{ x: card.x, y: card.y }, { x: card.x + card.width, y: card.y }].map(translate),
      color, dash: style.dash,
    });
    text(card.x + 12, card.y + shift + 23, `${annotation.number} ${style.icon} ${style.label}`, 14, color, true);
    let y = card.y + shift + 44;
    for (const lines of descriptions[annotation.number - 1]) {
      for (const line of lines) {
        text(card.x + 12, y, line, 12);
        y += rowHeight;
      }
      y += 4;
    }
  }
  text(start, height - 13, "Made with Good Design Reasons", 10, muted);
  return { width, height, items };
}

export function createScene(workspace: Workspace): Scene {
  const before = renderFigure(workspace.before, workspace.after ? "Before" : "", 0);
  if (!workspace.after) return before;
  const after = renderFigure(workspace.after, "After", before.width + 12);
  const width = before.width + 12 + after.width;
  const height = Math.max(before.height, after.height);
  return {
    width, height,
    items: [{ kind: "rect", box: { x: 0, y: 0, width, height }, fill: "#c4cec3" }, ...before.items, ...after.items],
  };
}

export async function drawScene(scene: Scene, scale: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = scene.width * scale;
  canvas.height = scene.height * scale;
  if (canvas.width * canvas.height > 32_000_000 || Math.max(canvas.width, canvas.height) > 16_384) {
    throw new Error("This figure is too large to rasterize. Use SVG or export fewer marks.");
  }
  const ctx = canvasContext(canvas);
  ctx.scale(scale, scale);
  for (const item of scene.items) {
    if (item.kind === "image") {
      const { x, y, width, height } = item.box;
      ctx.drawImage(await loadImage(item.url), x, y, width, height);
    } else if (item.kind === "rect") {
      const { x, y, width, height } = item.box;
      if (item.fill !== "none") {
        ctx.fillStyle = item.fill;
        ctx.fillRect(x, y, width, height);
      }
      if (item.stroke) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = item.stroke;
        ctx.setLineDash([...(item.dash ?? [])]);
        ctx.strokeRect(x, y, width, height);
      }
    } else if (item.kind === "line" && item.points.length) {
      ctx.beginPath();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = item.color;
      ctx.setLineDash([...item.dash]);
      ctx.moveTo(item.points[0].x, item.points[0].y);
      for (const point of item.points.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else if (item.kind === "text") {
      ctx.fillStyle = item.color;
      ctx.font = font(item.size, item.bold);
      ctx.fillText(item.value, item.x, item.y);
    }
  }
  return canvas;
}

function xml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function sceneSvg(scene: Scene): string {
  const boxAttrs = ({ x, y, width, height }: Rect) => `x="${x}" y="${y}" width="${width}" height="${height}"`;
  const dash = (pattern?: readonly number[]) => pattern?.length ? ` stroke-dasharray="${pattern.join(" ")}"` : "";
  const children = scene.items.map(item => {
    if (item.kind === "image") {
      if (!/^data:image\/(?:png|jpeg|webp);base64,/u.test(item.url)) throw new Error("Unsupported image data.");
      return `<image ${boxAttrs(item.box)} href="${xml(item.url)}"><title>${xml(item.alt)}</title></image>`;
    }
    if (item.kind === "rect") return `<rect ${boxAttrs(item.box)} fill="${item.fill}"${item.stroke ? ` stroke="${item.stroke}" stroke-width="2"${dash(item.dash)}` : ""}/>`;
    if (item.kind === "line") return item.points.length ?
      `<polyline points="${item.points.map(p => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="${item.color}" stroke-width="1.6"${dash(item.dash)}/>` : "";
    return `<text x="${item.x}" y="${item.y}" font-family="system-ui,sans-serif" font-size="${item.size}" font-weight="${item.bold ? 700 : 400}" fill="${item.color}">${xml(item.value)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" role="img"><title>Good Design Reasons annotated figure</title>${children.join("")}</svg>`;
}
