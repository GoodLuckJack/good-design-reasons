// SPDX-License-Identifier: MIT

import { maxImageDataUrlLength } from "../core/validation.ts";
import type { Doc } from "../core/document.ts";

export const maxFileBytes = 12 * 1024 * 1024;

function readHeader(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const four = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (bytes.length >= 33 && view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a && four(12) === "IHDR" && view.getUint32(8) === 13) {
    return { type: "image/png", width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes.length >= 30 && four(0) === "RIFF" && four(8) === "WEBP") {
    let width = 0;
    let height = 0;
    if (four(12) === "VP8X") {
      width = 1 + (bytes[24] | bytes[25] << 8 | bytes[26] << 16);
      height = 1 + (bytes[27] | bytes[28] << 8 | bytes[29] << 16);
    } else if (four(12) === "VP8L" && bytes[20] === 0x2f) {
      const dimensions = view.getUint32(21, true);
      width = 1 + (dimensions & 0x3fff);
      height = 1 + (dimensions >>> 14 & 0x3fff);
    } else if (four(12) === "VP8 " && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
      width = view.getUint16(26, true) & 0x3fff;
      height = view.getUint16(28, true) & 0x3fff;
    }
    return { type: "image/webp", width, height };
  }
  if (bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2;
    while (offset + 4 <= bytes.length && bytes[offset] === 255) {
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 218 || marker === 217 || offset + 2 > bytes.length) break;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (length >= 8 && marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker)) {
        return { type: "image/jpeg", width: view.getUint16(offset + 5), height: view.getUint16(offset + 3) };
      }
      offset += length;
    }
  }
  throw new Error("Choose a valid PNG, JPEG or WebP image.");
}

export function canvasContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not create a drawing canvas.");
  return context;
}

export async function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  return image;
}

export async function sanitizeRaster(input: Blob, alt: string): Promise<Doc["image"]> {
  if (input.size > maxFileBytes) throw new Error("Choose an image up to 12 MB.");
  const buffer = await input.arrayBuffer();
  const header = readHeader(new Uint8Array(buffer));
  if (!header.width || !header.height || header.width > 8192 || header.height > 8192 ||
    header.width * header.height > 24_000_000) {
    throw new Error("Choose an image up to 8,192 pixels per side and 24 megapixels.");
  }
  const url = URL.createObjectURL(new Blob([buffer], { type: header.type }));
  try {
    const image = await loadImage(url);
    if (!image.naturalWidth || !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 24_000_000) {
      throw new Error("The decoded image is too large.");
    }
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, 4800 / Math.max(image.naturalWidth, image.naturalHeight));
    let dataUrl: string;
    do {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvasContext(canvas);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const type = header.type === "image/jpeg" ? "image/jpeg" : "image/png";
      dataUrl = await blobDataUrl(await encodeRaster(canvas, type, 0.94));
      scale *= 0.8;
    } while (dataUrl.length > maxImageDataUrlLength);
    if (dataUrl === "data:,") throw new Error("The image could not be encoded.");
    return { width: canvas.width, height: canvas.height, alt, dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function sanitizeEmbeddedImage(image: Doc["image"]): Promise<Doc["image"]> {
  if (!image.dataUrl) return image;
  const payload = image.dataUrl.slice(image.dataUrl.indexOf(",") + 1);
  const bytes = Uint8Array.from(atob(payload), character => character.charCodeAt(0));
  return sanitizeRaster(new Blob([bytes]), image.alt);
}

/** Retain the image data and discard metadata emitted by browser encoders. */
export async function cleanRasterBlob(blob: Blob): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const parts: BlobPart[] = [];
  if (blob.type === "image/png" && bytes.length >= 33 &&
    view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    const retained = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS"]);
    parts.push(bytes.subarray(0, 8));
    for (let start = 8; start + 12 <= bytes.length;) {
      const end = start + view.getUint32(start) + 12;
      if (end > bytes.length) break;
      const kind = String.fromCharCode(...bytes.subarray(start + 4, start + 8));
      if (retained.has(kind)) parts.push(bytes.subarray(start, end));
      if (kind === "IEND") return new Blob(parts, { type: blob.type });
      start = end;
    }
  } else if (blob.type === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216) {
    parts.push(bytes.subarray(0, 2));
    for (let start = 2; start + 3 < bytes.length && bytes[start] === 255;) {
      let markerOffset = start + 1;
      while (bytes[markerOffset] === 255) markerOffset++;
      const marker = bytes[markerOffset];
      if (marker === 218) {
        parts.push(bytes.subarray(start));
        return new Blob(parts, { type: blob.type });
      }
      if (markerOffset + 2 >= bytes.length) break;
      const length = view.getUint16(markerOffset + 1);
      const end = markerOffset + 1 + length;
      if (length < 2 || end > bytes.length) break;
      if ((marker < 224 || marker > 239) && marker !== 254) parts.push(bytes.subarray(start, end));
      start = end;
    }
  }
  throw new Error("The browser returned invalid encoded image data.");
}

export async function encodeRaster(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg", quality?: number) {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => {
    if (value && value.type === type) resolve(value);
    else reject(new Error("The browser could not encode the image."));
  }, type, quality));
  return cleanRasterBlob(blob);
}

function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function cleanEmbeddedMetadata(image: Doc["image"]): Promise<Doc["image"]> {
  if (!image.dataUrl) return image;
  const [, type, data] = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(image.dataUrl) ?? [];
  if (!type) throw new Error("Expected normalized PNG or JPEG data.");
  const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  return { ...image, dataUrl: await blobDataUrl(await cleanRasterBlob(new Blob([bytes], { type }))) };
}
