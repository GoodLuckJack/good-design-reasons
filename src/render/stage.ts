// SPDX-License-Identifier: MIT

import type { Doc, Mark, Region } from "../core/document.ts";
import type { Point } from "../core/layout.ts";
import type { RGB } from "../core/contrast.ts";
import { canvasContext, loadImage } from "./raster.ts";
import { badgePlacer } from "./badges.ts";

export const verdictStyle = {
  good: { label: "Good", icon: "✓", color: "#225b44", dash: [] },
  bad: { label: "Bad", icon: "×", color: "#973b32", dash: [7, 4] },
  depends: { label: "Depends", icon: "~", color: "#654879", dash: [2, 4] },
} as const;

export function dragRegion(a: Point, b: Point): Region {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

type BadgeHit = { mark: Mark; x: number; y: number; width: number; height: number };

export function createStage(
  doc: Doc, onRegion: (region: Region) => void, onPick: (color: RGB) => void,
  onActivate: () => void, isPicking: () => boolean, onError: () => void,
  onSelectMark?: (mark: Mark) => void, getSelectedId?: () => string | undefined,
) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", doc.image.alt || "Design image");
  const scale = Math.min(1, 1200 / Math.max(doc.image.width, doc.image.height));
  canvas.width = Math.max(1, Math.round(doc.image.width * scale));
  canvas.height = Math.max(1, Math.round(doc.image.height * scale));
  const ctx = canvasContext(canvas);
  let image: HTMLImageElement | undefined;
  let origin: Point | undefined;
  let pointer: number | undefined;
  let badgeHits: BadgeHit[] = [];

  function drawMark(
    region: Region, verdict: Mark["verdict"], place: ReturnType<typeof badgePlacer>,
    mark?: Mark, number?: number,
  ) {
    const style = verdictStyle[verdict];
    const size = Math.max(18, Math.min(26, canvas.width / 28));
    const x = region.x * canvas.width;
    const y = region.y * canvas.height;
    const w = region.w * canvas.width;
    const h = region.h * canvas.height;
    const selected = Boolean(mark && getSelectedId?.() === mark.id);

    if (selected && (w || h)) {
      ctx.save();
      ctx.strokeStyle = "rgba(89, 52, 145, 0.28)";
      ctx.lineWidth = Math.max(6, size / 3.2);
      ctx.setLineDash([]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    ctx.strokeStyle = style.color;
    ctx.lineWidth = selected ? Math.max(2.4, size / 8) : Math.max(1.6, size / 10);
    ctx.setLineDash([...style.dash]);
    if (w || h) ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    if (number === undefined) return;

    const label = String(number).padStart(2, "0");
    ctx.font = `700 ${Math.round(size * 0.56)}px system-ui, sans-serif`;
    const badgeWidth = Math.max(size + 4, ctx.measureText(label).width + 10);
    const badge = place({ x, y, width: w, height: h }, badgeWidth, size);
    if (mark) badgeHits.push({ mark, x: badge.x, y: badge.y, width: badgeWidth, height: size });

    if (!w && !h) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = style.color;
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    }

    ctx.fillStyle = "#fff";
    ctx.fillRect(badge.x - 1.5, badge.y - 1.5, badgeWidth + 3, size + 3);
    ctx.fillStyle = style.color;
    ctx.fillRect(badge.x, badge.y, badgeWidth, size);
    if (selected) {
      ctx.strokeStyle = "#1b1721";
      ctx.lineWidth = 2;
      ctx.strokeRect(badge.x - 2, badge.y - 2, badgeWidth + 4, size + 4);
    }
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, badge.x + badgeWidth / 2, badge.y + size / 2 + 0.5);
  }

  function paint(draft?: Region) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (image) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    badgeHits = [];
    const place = badgePlacer({ x: 0, y: 0, width: canvas.width, height: canvas.height });
    doc.marks.forEach((mark, index) => drawMark(mark.region, mark.verdict, place, mark, index + 1));
    if (draft) drawMark(draft, "depends", place);
  }
  paint();
  if (doc.image.dataUrl) {
    void loadImage(doc.image.dataUrl).then(loaded => { image = loaded; paint(); }, onError);
  } else {
    canvas.classList.add("unavailable");
  }

  function position(event: PointerEvent): Point {
    const box = canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    };
  }

  function findBadge(point: Point): Mark | undefined {
    const px = point.x * canvas.width;
    const py = point.y * canvas.height;
    const pad = 4;
    for (let index = badgeHits.length - 1; index >= 0; index--) {
      const hit = badgeHits[index];
      if (px >= hit.x - pad && px <= hit.x + hit.width + pad &&
        py >= hit.y - pad && py <= hit.y + hit.height + pad) {
        return hit.mark;
      }
    }
    return undefined;
  }

  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointer !== undefined || !image) return;
    event.preventDefault();
    onActivate();
    origin = position(event);
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
  });
  canvas.addEventListener("pointermove", event => {
    if (pointer === event.pointerId && origin && !isPicking()) paint(dragRegion(origin, position(event)));
  });
  canvas.addEventListener("pointerup", event => {
    if (pointer !== event.pointerId || !origin || !image) return;
    const point = position(event);
    const start = origin;
    origin = undefined;
    pointer = undefined;
    if (isPicking()) {
      const sample = document.createElement("canvas");
      sample.width = sample.height = 1;
      const sampleContext = canvasContext(sample);
      sampleContext.fillStyle = "#fff";
      sampleContext.fillRect(0, 0, 1, 1);
      const x = Math.min(image.naturalWidth - 1, Math.floor(point.x * image.naturalWidth));
      const y = Math.min(image.naturalHeight - 1, Math.floor(point.y * image.naturalHeight));
      sampleContext.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
      const data = sampleContext.getImageData(0, 0, 1, 1).data;
      onPick([data[0], data[1], data[2]]);
    } else {
      const box = canvas.getBoundingClientRect();
      const movement = Math.hypot((point.x - start.x) * box.width, (point.y - start.y) * box.height);
      if (movement < 4 && onSelectMark) {
        const hit = findBadge(point);
        if (hit) {
          onSelectMark(hit);
          paint();
          return;
        }
      }
      onRegion(dragRegion(start, movement < 4 ? start : point));
    }
    paint();
  });
  function cancel(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    origin = undefined;
    pointer = undefined;
    paint();
  }
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  return { canvas, paint };
}
