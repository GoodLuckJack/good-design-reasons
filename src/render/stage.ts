// SPDX-License-Identifier: MIT

import type { Doc, Mark, Region } from "../core/document.ts";
import type { Point } from "../core/layout.ts";
import type { RGB } from "../core/contrast.ts";
import { canvasContext, loadImage } from "./raster.ts";
import { badgePlacer } from "./badges.ts";
import { paintNativeExample } from "./examples.ts";

export const verdictStyle = {
  good: { label: "Good", icon: "✓", color: "#225b44", dash: [] },
  bad: { label: "Bad", icon: "×", color: "#973b32", dash: [7, 4] },
  depends: { label: "Depends", icon: "~", color: "#654879", dash: [2, 4] },
} as const;

export function dragRegion(a: Point, b: Point): Region {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export type StageDraft = {
  region: Region;
  verdict: Mark["verdict"];
  editingId?: string;
};

type BadgeHit = { mark: Mark; x: number; y: number; width: number; height: number };

const badgeScaleFactor = { compact: 0.84, medium: 1, large: 1.2 } as const;
const maxStageEdge = 8192;
const maxStagePixels = 32_000_000;

export function createStage(
  doc: Doc, onRegion: (region: Region) => void, onPick: (color: RGB) => void,
  onActivate: () => void, isPicking: () => boolean, onError: () => void,
  onSelectMark?: (mark: Mark) => void, getSelectedId?: () => string | undefined,
  getDraft?: () => StageDraft | undefined,
) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", doc.image.alt || "Design image");

  // Normalized coordinates keep marks proportional. The canvas backing store
  // follows the content box in physical pixels, subject to memory limits.
  const aspect = doc.image.height / doc.image.width;
  const uiW = 1000;
  const uiH = uiW * aspect;

  canvas.style.aspectRatio = `${doc.image.width} / ${doc.image.height}`;

  function computeBufferSize(cssWidth: number, cssHeight: number) {
    const dpr = window.devicePixelRatio || 1;
    let targetW = Math.max(1, Math.round(cssWidth * dpr));
    let targetH = Math.max(1, Math.round(cssHeight * dpr));
    const maxEdge = Math.max(targetW, targetH);
    if (maxEdge > maxStageEdge) {
      const shrink = maxStageEdge / maxEdge;
      targetW = Math.max(1, Math.round(targetW * shrink));
      targetH = Math.max(1, Math.round(targetH * shrink));
    }
    const pixels = targetW * targetH;
    if (pixels > maxStagePixels) {
      const shrink = Math.sqrt(maxStagePixels / pixels);
      targetW = Math.max(1, Math.round(targetW * shrink));
      targetH = Math.max(1, Math.round(targetH * shrink));
    }
    return { width: targetW, height: targetH };
  }

  // Avoid allocating a desktop-size buffer before the stage is attached.
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvasContext(canvas);
  const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const badgeFactor = badgeScaleFactor[doc.style.badgeSize ?? "medium"];

  let image: HTMLImageElement | undefined;
  let origin: Point | undefined;
  let pointer: number | undefined;
  let liveDrag: Region | undefined;
  let badgeHits: BadgeHit[] = [];
  let dashPhase = 0;
  let rafId: number | undefined;
  let disposed = false;

  function syncBufferToDisplay() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const next = computeBufferSize(rect.width, rect.height);
    if (canvas.width !== next.width || canvas.height !== next.height) {
      canvas.width = next.width;
      canvas.height = next.height;
      return true;
    }
    return false;
  }

  function drawMark(
    region: Region, verdict: Mark["verdict"], place: ReturnType<typeof badgePlacer>,
    mark: Mark, number: number,
  ) {
    const style = verdictStyle[verdict];
    const baseSize = 28 * badgeFactor;
    const x = region.x * uiW;
    const y = region.y * uiH;
    const w = region.w * uiW;
    const h = region.h * uiH;
    const selected = getSelectedId?.() === mark.id;

    if (selected && (w || h)) {
      ctx.save();
      ctx.strokeStyle = "rgba(89, 52, 145, 0.24)";
      ctx.lineWidth = Math.max(6, baseSize / 3);
      ctx.setLineDash([]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    ctx.strokeStyle = style.color;
    ctx.lineWidth = selected ? Math.max(2.6, baseSize / 8) : Math.max(2.0, baseSize / 10);
    ctx.setLineDash([...style.dash]);
    ctx.lineDashOffset = 0;
    if (w || h) ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    const label = String(number).padStart(2, "0");
    ctx.font = `700 ${Math.round(baseSize * 0.56)}px system-ui, sans-serif`;
    const badgeWidth = Math.max(baseSize + 6, ctx.measureText(label).width + 12);
    const placement = place({ x, y, width: w, height: h }, badgeWidth, baseSize);
    const snapX = (value: number) => Math.round(value * canvas.width / uiW) * uiW / canvas.width;
    const snapY = (value: number) => Math.round(value * canvas.height / uiH) * uiH / canvas.height;
    const badge = {
      x: snapX(placement.x), y: snapY(placement.y),
      width: snapX(placement.x + badgeWidth) - snapX(placement.x),
      height: snapY(placement.y + baseSize) - snapY(placement.y),
    };
    badgeHits.push({ mark, ...badge });

    if (!w && !h) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
      ctx.fillStyle = style.color;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }

    ctx.fillStyle = "#fff";
    ctx.fillRect(badge.x - 1.5, badge.y - 1.5, badgeWidth + 3, baseSize + 3);
    ctx.fillStyle = style.color;
    ctx.fillRect(badge.x, badge.y, badge.width, badge.height);
    if (selected) {
      ctx.strokeStyle = "#1b1721";
      ctx.lineWidth = 2;
      ctx.strokeRect(badge.x - 2, badge.y - 2, badgeWidth + 4, baseSize + 4);
    }
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, badge.x + badge.width / 2, badge.y + badge.height / 2 + 0.5);
  }

  function drawMarchingAnts(region: Region, verdict: Mark["verdict"]) {
    const color = verdictStyle[verdict].color;
    const x = region.x * uiW;
    const y = region.y * uiH;
    const w = region.w * uiW;
    const h = region.h * uiH;
    const strokeW = 2.6;

    ctx.save();
    if (w > 0 || h > 0) {
      ctx.fillStyle = "rgba(89, 52, 145, 0.08)";
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
      ctx.lineWidth = strokeW + 1.4;
      ctx.setLineDash([]);
      ctx.strokeRect(x, y, w, h);

      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -dashPhase;
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      const handle = 8;
      const half = handle / 2;
      for (const [hx, hy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(hx - half, hy - half, handle, handle);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(hx - half, hy - half, handle, handle);
      }
    } else {
      const radius = 15;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
      ctx.lineWidth = strokeW + 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW;
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -dashPhase;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = color;
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    ctx.restore();
  }

  function renderFrame() {
    const scaleX = canvas.width / uiW;
    const scaleY = canvas.height / uiH;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, uiW, uiH);
    if (!paintNativeExample(ctx, doc.image, uiW, uiH) && image) {
      ctx.drawImage(image, 0, 0, uiW, uiH);
    }
    badgeHits = [];
    const place = badgePlacer({ x: 0, y: 0, width: uiW, height: uiH });
    const draft = liveDrag
      ? { region: liveDrag, verdict: getDraft?.()?.verdict ?? "depends" as const, editingId: getDraft?.()?.editingId }
      : getDraft?.();

    doc.marks.forEach((mark, index) => {
      if (draft?.editingId === mark.id) return;
      drawMark(mark.region, mark.verdict, place, mark, index + 1);
    });
    if (draft) drawMarchingAnts(draft.region, draft.verdict);
  }

  function tick() {
    rafId = undefined;
    const activeDraft = Boolean(liveDrag || getDraft?.());
    if (!activeDraft || !canvas.isConnected || reducedMotion) return;
    dashPhase = (dashPhase + 0.6) % 26;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function paint(draft?: Region) {
    liveDrag = draft;
    renderFrame();
    const shouldAnimate = Boolean((liveDrag || getDraft?.()) && !reducedMotion);
    if (shouldAnimate && rafId === undefined) {
      rafId = requestAnimationFrame(tick);
    } else if (!shouldAnimate && rafId !== undefined) {
      cancelAnimationFrame(rafId);
      rafId = undefined;
    }
  }

  const resize = () => {
    if (!disposed && syncBufferToDisplay()) renderFrame();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener("resize", resize);
  if (doc.image.dataUrl) {
    void loadImage(doc.image.dataUrl).then(loaded => {
      if (disposed) return;
      image = loaded;
      syncBufferToDisplay();
      paint(liveDrag);
    }, () => { if (!disposed) onError(); });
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
    const px = point.x * uiW;
    const py = point.y * uiH;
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
    liveDrag = undefined;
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
    liveDrag = undefined;
    paint();
  }
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("lostpointercapture", cancel);
  function dispose() {
    disposed = true;
    observer.disconnect();
    window.removeEventListener("resize", resize);
    if (rafId !== undefined) cancelAnimationFrame(rafId);
  }
  return { canvas, paint, dispose };
}
