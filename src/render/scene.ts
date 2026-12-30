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
  | { kind: "rect"; box: Rect; fill: string; stroke?: string; strokeWidth?: number; dash?: readonly number[] }
  | { kind: "line"; points: readonly Point[]; color: string; width?: number; dash: readonly number[] }
  | { kind: "text"; x: number; y: number; value: string; size: number; color: string; bold: boolean; serif?: boolean }
  | { kind: "image"; box: Rect; url: string; alt: string };

export type Scene = { width: number; height: number; items: Drawing[] };

const bodyLineHeight = 17;
const smallLineHeight = 15;
const cardWidth = 286;
const singleWidthLimit = 760;
const compareWidthLimit = 620;
const padX = 24;
const exportBadgeHeight = { compact: 18, medium: 21, large: 25 } as const;

type Palette = {
  bg: string;
  surface: string;
  border: string;
  ink: string;
  muted: string;
  evidenceBg: string;
  good: string;
  bad: string;
  depends: string;
  pillBeforeBg: string;
  pillBeforeInk: string;
  pillAfterBg: string;
  pillAfterInk: string;
};

function palette(dark: boolean): Palette {
  return dark ? {
    bg: "#19181e",
    surface: "#23212a",
    border: "#3c3847",
    ink: "#f3eff8",
    muted: "#c4bdd0",
    evidenceBg: "#2c2935",
    good: "#98d4b1",
    bad: "#ffaba5",
    depends: "#d9bdf5",
    pillBeforeBg: "#3b3547",
    pillBeforeInk: "#f3eff8",
    pillAfterBg: "#204736",
    pillAfterInk: "#b8ebd0",
  } : {
    bg: "#f7f6f2",
    surface: "#ffffff",
    border: "#ddd9d0",
    ink: "#1b1f23",
    muted: "#525a62",
    evidenceBg: "#f2f1ec",
    good: "#1f5c43",
    bad: "#9a3235",
    depends: "#634287",
    pillBeforeBg: "#e8e5df",
    pillBeforeInk: "#2c3238",
    pillAfterBg: "#dfeee6",
    pillAfterInk: "#174834",
  };
}

function font(size: number, bold: boolean, serif = false) {
  const family = serif ? "Georgia, serif" : "system-ui, sans-serif";
  return `${bold ? "700" : "400"} ${size}px ${family}`;
}

function wrap(value: string, ctx: CanvasRenderingContext2D, width: number, size: number, bold: boolean, serif = false) {
  ctx.font = font(size, bold, serif);
  const lines: string[] = [];
  for (const paragraph of value.split(/\r\n|[\r\n]/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (!word) continue;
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

type CardBlock = {
  label: string;
  labelColor: string;
  headingLines?: string[];
  bodyLines: string[];
  size: number;
  lineHeight: number;
  tinted?: boolean;
};

function cleanComparisonTitle(title: string, badge: "" | "BEFORE" | "AFTER") {
  if (!badge) return title;
  return title
    .replace(/^(?:Before|After)\s*[·:-]\s*/i, "")
    .replace(/\s*[·:-]\s*(?:Before|After)$/i, "")
    .trim() || title;
}

function collectCitations(docs: readonly Doc[]): string {
  const codes = new Set<string>();
  for (const doc of docs) {
    for (const mark of doc.marks) {
      const entry = principles.find(item => item.id === mark.principle);
      if (entry) codes.add(entry.source.criterion.split(" ")[0]);
    }
  }
  if (!codes.size) return "";
  return "References: W3C WCAG 2.2 (" + [...codes].sort().join(", ") + ")";
}

function renderPanel(
  fig: Doc, badge: "" | "BEFORE" | "AFTER", offsetX: number, colors: Palette,
  comparison: boolean, includeFooter: boolean,
): { width: number; height: number; items: Drawing[] } {
  const ctx = canvasContext(document.createElement("canvas"));
  const showLeaders = fig.style.showLeaders ?? true;
  const showEvidence = fig.style.showEvidence ?? true;
  const showFooter = includeFooter && (fig.style.showFooter ?? true);
  const badgeH = exportBadgeHeight[fig.style.badgeSize ?? "medium"];
  const widthLimit = comparison ? compareWidthLimit : singleWidthLimit;
  const scale = Math.min(1, widthLimit / Math.max(fig.image.width, fig.image.height));
  const imageSize = {
    width: Math.max(1, Math.round(fig.image.width * scale)),
    height: Math.max(1, Math.round(fig.image.height * scale)),
  };
  const effectiveLayout = comparison ? "cards" : fig.style.layout;
  const effectiveCardWidth = comparison
    ? Math.max(220, Math.floor((imageSize.width - 12) / Math.max(1, Math.min(2, fig.marks.length || 1))))
    : cardWidth;

  const blocksByMark: CardBlock[][] = fig.marks.map(mark => {
    const entry = principles.find(item => item.id === mark.principle);
    const verdictColor = colors[mark.verdict];
    const innerWidth = effectiveCardWidth - 28;
    const blocks: CardBlock[] = [
      {
        label: "WHAT",
        labelColor: colors.muted,
        bodyLines: wrap(mark.what, ctx, innerWidth, 12.5, false),
        size: 12.5,
        lineHeight: bodyLineHeight,
      },
      {
        label: "WHY",
        labelColor: colors.muted,
        headingLines: wrap(
          entry ? `${entry.name} (WCAG ${entry.source.criterion.split(" ")[0]})` : "Design rationale",
          ctx, innerWidth, 12, true,
        ),
        bodyLines: wrap(mark.why, ctx, innerWidth, 12, false),
        size: 12,
        lineHeight: bodyLineHeight,
      },
    ];
    if (mark.try) {
      blocks.push({
        label: "TRY",
        labelColor: verdictColor,
        bodyLines: wrap(mark.try, ctx, innerWidth, 12, false),
        size: 12,
        lineHeight: bodyLineHeight,
      });
    }
    if (showEvidence && mark.evidence) {
      blocks.push({
        label: "EVIDENCE",
        labelColor: colors.muted,
        bodyLines: wrap(mark.evidence.value, ctx, innerWidth - 14, 11, false),
        size: 11,
        lineHeight: smallLineHeight,
        tinted: true,
      });
    }
    return blocks;
  });

  function measureCard(blocks: CardBlock[]) {
    let h = 44; // top bar + badge header
    for (const block of blocks) {
      h += 14; // label row
      if (block.headingLines?.length) h += block.headingLines.length * 16 + 2;
      h += block.bodyLines.length * block.lineHeight;
      h += block.tinted ? 16 : 9;
    }
    return h + 8;
  }

  const layout = layoutFigure(
    imageSize,
    fig.marks.map((mark, index) => ({
      id: mark.id,
      region: mark.region,
      cardHeight: measureCard(blocksByMark[index]),
    })),
    effectiveLayout,
    effectiveCardWidth,
  );

  const width = Math.max(340, Math.ceil(layout.width + (padX - 16) * 2));
  const layoutShiftX = Math.round((width - layout.width) / 2);
  const displayTitle = cleanComparisonTitle(fig.title, badge);
  const titleSize = comparison ? 20 : 24;
  const titleLineHeight = comparison ? 25 : 30;
  const heading = wrap(displayTitle, ctx, width - padX * 2, titleSize, true, true);
  const subtitleParts = [fig.image.alt.trim(), fig.style.author?.trim() ?? ""].filter(Boolean);
  const alt = subtitleParts.length ? wrap(subtitleParts.join(" · "), ctx, width - padX * 2, 12, false) : [];
  const pillOffset = badge ? 26 : 0;
  const headerBottom = 22 + pillOffset + heading.length * titleLineHeight + (alt.length ? alt.length * 16 + 4 : 0) + 12;
  const shiftY = headerBottom + 4;
  const footerSpace = showFooter ? 38 : 14;
  const height = Math.ceil(shiftY + layout.height + footerSpace);

  const items: Drawing[] = [];
  const translate = <T extends Point>(point: T): T => ({ ...point, x: point.x + offsetX + layoutShiftX, y: point.y + shiftY });
  const text = (x: number, y: number, value: string, size: number, color = colors.ink, bold = false, serif = false) =>
    items.push({ kind: "text", x: x + offsetX, y, value, size, color, bold, serif });

  if (!comparison) {
    items.push({ kind: "rect", box: { x: offsetX, y: 0, width, height }, fill: colors.bg });
  }

  if (badge) {
    const pillW = badge === "BEFORE" ? 66 : 58;
    const pillBg = badge === "BEFORE" ? colors.pillBeforeBg : colors.pillAfterBg;
    const pillInk = badge === "BEFORE" ? colors.pillBeforeInk : colors.pillAfterInk;
    items.push({ kind: "rect", box: { x: offsetX + padX, y: 18, width: pillW, height: 20 }, fill: pillBg });
    text(padX + 9, 32, badge, 10.5, pillInk, true);
  }

  const titleStartY = 22 + pillOffset + titleSize - 2;
  heading.forEach((line, index) => text(padX, titleStartY + index * titleLineHeight, line, titleSize, colors.ink, true, true));
  const altStartY = titleStartY + (heading.length - 1) * titleLineHeight + 19;
  alt.forEach((line, index) => text(padX, altStartY + index * 16, line, 12, colors.muted));

  items.push({
    kind: "line",
    points: [{ x: offsetX + padX, y: headerBottom }, { x: offsetX + width - padX, y: headerBottom }],
    color: colors.border,
    width: 1,
    dash: [],
  });

  const imgBox = translate(layout.image);
  items.push({ kind: "rect", box: imgBox, fill: colors.surface, stroke: colors.border, strokeWidth: 1 });
  if (fig.image.dataUrl) {
    items.push({ kind: "image", box: imgBox, url: fig.image.dataUrl, alt: fig.image.alt });
  } else {
    text(layout.image.x + layoutShiftX + 10, layout.image.y + shiftY + 18, "Image not embedded", 11, colors.muted);
  }

  // Draw clean edge-anchored leader lines first (behind badges and cards)
  if (showLeaders) {
    for (const annotation of layout.marks) {
      if (!annotation.leader.length) continue;
      const mark = fig.marks[annotation.number - 1];
      const style = verdictStyle[mark.verdict];
      const color = colors[mark.verdict];
      const region = annotation.region;
      const cardOnRight = annotation.card.x >= layout.image.x + layout.image.width;
      const startPoint: Point = (region.width || region.height)
        ? { x: cardOnRight ? region.x + region.width : region.x, y: annotation.anchor.y }
        : annotation.anchor;
      const routed = [startPoint, ...annotation.leader.slice(1)].map(translate);
      items.push({ kind: "line", points: routed, color, width: 1.6, dash: style.dash });
      items.push({
        kind: "rect",
        box: { x: routed[0].x - 2.5, y: routed[0].y - 2.5, width: 5, height: 5 },
        fill: color,
      });
    }
  }

  const placeBadge = badgePlacer(layout.image);
  for (const annotation of layout.marks) {
    const mark = fig.marks[annotation.number - 1];
    const style = verdictStyle[mark.verdict];
    const color = colors[mark.verdict];
    const numText = String(annotation.number).padStart(2, "0");
    const region = annotation.region;
    if (region.width || region.height) {
      items.push({ kind: "rect", box: translate(region), fill: "none", stroke: style.color, strokeWidth: 2, dash: style.dash });
    }
    const badgeFontSize = Math.round(badgeH * 0.56);
    const badgeWidth = Math.max(badgeH + 3, numText.length * Math.round(badgeFontSize * 0.7) + 10);
    const badgeRect = placeBadge(region, badgeWidth, badgeH);
    if (!region.width && !region.height) {
      items.push({ kind: "rect", box: translate({ x: region.x - 3, y: region.y - 3, width: 6, height: 6 }), fill: style.color });
    }
    const placedBadge = translate(badgeRect);
    items.push({
      kind: "rect",
      box: { x: placedBadge.x - 1.5, y: placedBadge.y - 1.5, width: placedBadge.width + 3, height: placedBadge.height + 3 },
      fill: "#ffffff",
    });
    items.push({ kind: "rect", box: placedBadge, fill: style.color });
    ctx.font = font(badgeFontSize, true);
    const numW = ctx.measureText(numText).width;
    text(
      badgeRect.x + layoutShiftX + (badgeWidth - numW) / 2,
      badgeRect.y + shiftY + badgeH * 0.7,
      numText, badgeFontSize, "#ffffff", true,
    );

    const cardBox = translate(annotation.card);
    items.push({ kind: "rect", box: cardBox, fill: colors.surface, stroke: colors.border, strokeWidth: 1 });
    items.push({
      kind: "line",
      points: [{ x: cardBox.x, y: cardBox.y + 1.5 }, { x: cardBox.x + cardBox.width, y: cardBox.y + 1.5 }],
      color,
      width: 3,
      dash: style.dash,
    });

    // Card header badge + verdict
    items.push({ kind: "rect", box: { x: cardBox.x + 14, y: cardBox.y + 12, width: 24, height: 19 }, fill: style.color });
    text(annotation.card.x + layoutShiftX + 19, annotation.card.y + shiftY + 25.5, numText, 11, "#ffffff", true);
    text(annotation.card.x + layoutShiftX + 46, annotation.card.y + shiftY + 26, `${style.icon} ${style.label}`, 13.5, color, true);

    let y = annotation.card.y + shiftY + 46;
    for (const block of blocksByMark[annotation.number - 1]) {
      if (block.tinted) {
        const boxHeight = 14 + block.bodyLines.length * block.lineHeight + 8;
        items.push({
          kind: "rect",
          box: { x: cardBox.x + 12, y: y - 10, width: cardBox.width - 24, height: boxHeight },
          fill: colors.evidenceBg,
        });
        text(annotation.card.x + layoutShiftX + 19, y + 1, block.label, 9.5, block.labelColor, true);
        y += 15;
        for (const line of block.bodyLines) {
          text(annotation.card.x + layoutShiftX + 19, y, line, block.size, colors.muted, false);
          y += block.lineHeight;
        }
        y += 12;
      } else {
        text(annotation.card.x + layoutShiftX + 14, y, block.label, 9.5, block.labelColor, true);
        y += 15;
        if (block.headingLines?.length) {
          for (const line of block.headingLines) {
            text(annotation.card.x + layoutShiftX + 14, y, line, 12, colors.ink, true);
            y += 16;
          }
          y += 2;
        }
        for (const line of block.bodyLines) {
          text(annotation.card.x + layoutShiftX + 14, y, line, block.size, colors.ink, false);
          y += block.lineHeight;
        }
        y += 9;
      }
    }
  }

  if (showFooter) {
    const footerY = height - 15;
    items.push({
      kind: "line",
      points: [{ x: offsetX + padX, y: height - 32 }, { x: offsetX + width - padX, y: height - 32 }],
      color: colors.border,
      width: 1,
      dash: [],
    });
    const cite = collectCitations([fig]);
    if (cite) text(padX, footerY, cite, 10, colors.muted);
    const brandText = "Made with Good Design Reasons";
    ctx.font = font(10, false);
    const brandW = ctx.measureText(brandText).width;
    text(Math.max(padX, width - padX - brandW), footerY, brandText, 10, colors.muted);
  }

  return { width, height, items };
}

export function createScene(workspace: Workspace): Scene {
  const dark = workspace.before.style.theme === "dark";
  const showFooter = workspace.before.style.showFooter ?? true;
  const colors = palette(dark);
  if (!workspace.after) {
    return renderPanel(workspace.before, "", 0, colors, false, true);
  }
  const gapX = 20;
  const before = renderPanel(workspace.before, "BEFORE", 0, colors, true, false);
  const after = renderPanel(workspace.after, "AFTER", before.width + gapX, colors, true, false);
  const width = before.width + gapX + after.width;
  const bodyHeight = Math.max(before.height, after.height);
  const height = bodyHeight + (showFooter ? 38 : 14);
  const dividerX = before.width + Math.round(gapX / 2);

  const ctx = canvasContext(document.createElement("canvas"));
  const footerItems: Drawing[] = [
    { kind: "rect", box: { x: 0, y: 0, width, height }, fill: colors.bg },
    {
      kind: "line",
      points: [{ x: dividerX, y: 18 }, { x: dividerX, y: bodyHeight - 8 }],
      color: colors.border,
      width: 1,
      dash: [],
    },
  ];
  const trailingFooter: Drawing[] = [];
  if (showFooter) {
    trailingFooter.push({
      kind: "line",
      points: [{ x: padX, y: height - 34 }, { x: width - padX, y: height - 34 }],
      color: colors.border,
      width: 1,
      dash: [],
    });
    const cite = collectCitations([workspace.before, workspace.after]);
    if (cite) {
      trailingFooter.push({ kind: "text", x: padX, y: height - 15, value: cite, size: 10.5, color: colors.muted, bold: false });
    }
    const brandText = "Made with Good Design Reasons";
    ctx.font = font(10.5, false);
    const brandW = ctx.measureText(brandText).width;
    trailingFooter.push({
      kind: "text",
      x: Math.max(padX, width - padX - brandW),
      y: height - 15,
      value: brandText,
      size: 10.5,
      color: colors.muted,
      bold: false,
    });
  }

  return {
    width,
    height,
    items: [...footerItems, ...before.items, ...after.items, ...trailingFooter],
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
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
        ctx.lineWidth = item.strokeWidth ?? 2;
        ctx.strokeStyle = item.stroke;
        ctx.setLineDash([...(item.dash ?? [])]);
        ctx.strokeRect(x, y, width, height);
      }
    } else if (item.kind === "line" && item.points.length) {
      ctx.beginPath();
      ctx.lineWidth = item.width ?? 1.6;
      ctx.strokeStyle = item.color;
      ctx.setLineDash([...item.dash]);
      ctx.moveTo(item.points[0].x, item.points[0].y);
      for (const point of item.points.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else if (item.kind === "text") {
      ctx.fillStyle = item.color;
      ctx.font = font(item.size, item.bold, item.serif);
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
    if (item.kind === "rect") return `<rect ${boxAttrs(item.box)} fill="${item.fill}"${item.stroke ? ` stroke="${item.stroke}" stroke-width="${item.strokeWidth ?? 2}"${dash(item.dash)}` : ""}/>`;
    if (item.kind === "line") return item.points.length ?
      `<polyline points="${item.points.map(p => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="${item.color}" stroke-width="${item.width ?? 1.6}"${dash(item.dash)}/>` : "";
    const family = item.serif ? "Georgia,serif" : "system-ui,sans-serif";
    return `<text x="${item.x}" y="${item.y}" font-family="${family}" font-size="${item.size}" font-weight="${item.bold ? 700 : 400}" fill="${item.color}">${xml(item.value)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" role="img"><title>Good Design Reasons annotated figure</title>${children.join("")}</svg>`;
}
