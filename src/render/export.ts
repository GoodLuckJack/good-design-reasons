// SPDX-License-Identifier: MIT

import type { Doc } from "../core/document.ts";
import { principles } from "../core/principles.ts";
import type { Workspace } from "../core/workspace.ts";
import { createScene, drawScene, sceneSvg } from "./scene.ts";
import { verdictStyle } from "./stage.ts";
import { cleanEmbeddedMetadata, encodeRaster } from "./raster.ts";

function quoted(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]()#+.!|~<&>]/g, character =>
    character === "<" ? "&lt;" : character === ">" ? "&gt;" : character === "&" ? "&amp;" : "\\" + character);
}

function markdown(doc: Doc) {
  const showEvidence = doc.style.showEvidence ?? true;
  return [
    "# " + quoted(doc.title),
    ...(doc.style.author?.trim() ? ["*" + quoted(doc.style.author.trim()) + "*"] : []),
    ...(doc.image.alt ? [quoted(doc.image.alt)] : []),
    ...doc.marks.map((mark, index) => {
      const principle = principles.find(entry => entry.id === mark.principle)?.name ?? "Custom principle";
      return [
        `## ${index + 1}. ${verdictStyle[mark.verdict].label}`,
        "**What** " + quoted(mark.what),
        "**Why** " + quoted(principle + " — " + mark.why),
        ...(mark.try ? ["**Try** " + quoted(mark.try)] : []),
        ...(showEvidence && mark.evidence ? ["**Evidence** " + quoted(mark.evidence.value)] : []),
      ].join("\n\n");
    }),
  ].join("\n\n");
}

async function figurePdf(canvas: HTMLCanvasElement, width: number, height: number) {
  const jpeg = await encodeRaster(canvas, "image/jpeg", 0.94);
  const scale = Math.min(1, 14_400 / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const stream = `q\n${w} 0 0 ${h} 0 0 cm\n/Figure Do\nQ\n`;
  const parts: BlobPart[] = ["%PDF-1.4\n"];
  const offsets = [0];
  let length = 9;
  function append(value: string | Blob) {
    parts.push(value);
    length += typeof value === "string" ? new TextEncoder().encode(value).length : value.size;
  }
  function object(value: string, payload?: Blob) {
    offsets.push(length);
    append(`${offsets.length - 1} 0 obj\n${value}`);
    if (payload) {
      append(payload);
      append("\nendstream");
    }
    append("\nendobj\n");
  }
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Figure 4 0 R >> >> /Contents 5 0 R >>`);
  object(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`, jpeg);
  object(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  const xref = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) append(`${String(offset).padStart(10, "0")} 00000 n \n`);
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}

export async function copyFigurePng(workspace: Workspace): Promise<number> {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("Clipboard image copy is unavailable in this browser. Use Export to download PNG.");
  }
  const scale = workspace.before.style.exportScale ?? 2;
  // Safari requires clipboard.write to run in the original click activation.
  const png = drawScene(createScene(workspace), scale).then(canvas => encodeRaster(canvas, "image/png"));
  await Promise.all([navigator.clipboard.write([new ClipboardItem({ "image/png": png })]), png]);
  return scale;
}

export async function exportFigure(workspace: Workspace, format: string): Promise<void> {
  if (format === "json" || format === "svg") {
    const clean = async (doc: Doc) => ({ ...doc, image: await cleanEmbeddedMetadata(doc.image) });
    workspace = {
      ...workspace,
      before: await clean(workspace.before),
      ...(workspace.after ? { after: await clean(workspace.after) } : {}),
    };
  }
  let output: Blob;
  let extension = format;
  if (format === "json") {
    output = new Blob([JSON.stringify(workspace.after ? workspace : workspace.before, null, 2) + "\n"], { type: "application/json" });
  } else if (format === "markdown") {
    extension = "md";
    const contents = workspace.after ?
      "Before\n\n" + markdown(workspace.before) + "\n\nAfter\n\n" + markdown(workspace.after) : markdown(workspace.before);
    output = new Blob([contents + "\n\nMade with Good Design Reasons.\n"], { type: "text/markdown" });
  } else {
    const scene = createScene(workspace);
    const scale = workspace.before.style.exportScale ?? 2;
    if (format === "svg") output = new Blob([sceneSvg(scene)], { type: "image/svg+xml" });
    else if (format === "pdf") output = await figurePdf(await drawScene(scene, Math.max(2, scale)), scene.width, scene.height);
    else if (format === "png") output = await encodeRaster(await drawScene(scene, scale), "image/png");
    else throw new Error("Choose an export format.");
  }
  const link = document.createElement("a");
  const url = URL.createObjectURL(output);
  link.href = url;
  link.download = (workspace.before.title.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "").slice(0, 70).toLowerCase() || "design-critique") + "." + extension;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
