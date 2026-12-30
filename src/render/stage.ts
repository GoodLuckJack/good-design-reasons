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

export function createStage(
  doc: Doc, onRegion: (region: Region) => void, onPick: (color: RGB) => void,
  onActivate: () => void, isPicking: () => boolean, onError: () => void,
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

  function drawMark(region: Region, verdict: Mark["verdict"], place: ReturnType<typeof badgePlacer>, number?: number) {
    const style = verdictStyle[verdict];
    const size = Math.max(14, Math.min(24, canvas.width / 30));
    const x = region.x * canvas.width;
    const y = region.y * canvas.height;
    const w = region.w * canvas.width;
    const h = region.h * canvas.height;
    ctx.strokeStyle = style.color;
    ctx.lineWidth = Math.max(1.5, size / 10);
    ctx.setLineDash([...style.dash]);
    if (w || h) ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    if (number === undefined) return;
    const label = String(number);
    ctx.font = `bold ${size * 0.64}px system-ui`;
    const badgeWidth = Math.max(size, ctx.measureText(label).width + 9);
    const badge = place({ x, y, width: w, height: h }, badgeWidth, size);
    ctx.fillStyle = style.color;
    if (!w && !h) ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillRect(badge.x, badge.y, badgeWidth, size);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, badge.x + badgeWidth / 2, badge.y + size / 2);
  }

  function paint(draft?: Region) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (image) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const place = badgePlacer({ x: 0, y: 0, width: canvas.width, height: canvas.height });
    doc.marks.forEach((mark, index) => drawMark(mark.region, mark.verdict, place, index + 1));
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
