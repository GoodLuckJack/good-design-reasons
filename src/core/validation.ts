// SPDX-License-Identifier: MIT

import { badgeSizes, evidenceKinds, exportScales, layouts, themes, verdicts } from "./document.ts";
import type { Doc, Region } from "./document.ts";
import { isPrincipleId } from "./principles.ts";

export const maxImageDimension = 16_384;
export const maxImageDataUrlLength = 16 * 1024 * 1024;
export const imageDataUrlPattern = "^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}(?![\\s\\S])";
const rasterDataUrl = new RegExp(imageDataUrlPattern);

export type ValidationError = {
  code: "json" | "type" | "required" | "value" | "range" | "unknown" | "duplicate";
  path: string;
  message: string;
};

export type ValidationResult =
  | { ok: true; doc: Doc }
  | { ok: false; errors: ValidationError[] };

function nonblank(value: unknown): value is string {
  return typeof value === "string" && /\S/.test(value);
}

function unit(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

export function regionFits({ x, y, w, h }: Region): boolean {
  return unit(x) && unit(y) && unit(w) && unit(h) &&
    (x === 1 ? w === 0 : x + w <= 1) &&
    (y === 1 ? h === 0 : y + h <= 1);
}

export function parseDocument(json: string): ValidationResult {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return { ok: false, errors: [{ code: "json", path: "", message: "Enter valid JSON." }] };
  }
  return validateDocument(value);
}

export function validateDocument(value: unknown): ValidationResult {
  const errors: ValidationError[] = [];
  const add = (code: ValidationError["code"], path: string, message: string) => {
    errors.push({ code, path, message });
  };

  function object(
    input: unknown, path: string, required: readonly string[], optional: readonly string[] = [],
  ): Record<string, unknown> | undefined {
    if (input === null || typeof input !== "object" || Array.isArray(input)) {
      add("type", path, "Expected an object.");
      return;
    }
    const record = input as Record<string, unknown>;
    for (const key of required) {
      if (!Object.hasOwn(record, key)) add("required", path + "/" + key, "This field is required.");
    }
    for (const key of Object.keys(record)) {
      if (!required.includes(key) && !optional.includes(key)) {
        const pointerKey = key.replaceAll("~", "~0").replaceAll("/", "~1");
        add("unknown", path + "/" + pointerKey, "This field is not part of version 1.");
      }
    }
    return record;
  }

  function check(
    record: Record<string, unknown>, key: string, path: string,
    accepts: (field: unknown) => boolean, message: string, code: ValidationError["code"] = "value",
  ) {
    if (Object.hasOwn(record, key) && !accepts(record[key])) add(code, path + "/" + key, message);
  }

  function choice(record: Record<string, unknown>, key: string, path: string, values: readonly string[]) {
    check(record, key, path, field => typeof field === "string" && values.includes(field),
      "Choose one of " + values.join(", ") + ".");
  }

  const root = object(value, "", ["format", "version", "title", "image", "marks", "style"]);
  if (!root) return { ok: false, errors };

  check(root, "format", "", field => field === "good-design-reasons", "Expected good-design-reasons.");
  check(root, "version", "", field => field === 1, "Expected document version 1.");
  check(root, "title", "", nonblank, "Enter a title.");

  if (Object.hasOwn(root, "image")) {
    const image = object(root.image, "/image", ["width", "height", "alt"], ["dataUrl"]);
    if (image) {
      for (const key of ["width", "height"]) {
        check(image, key, "/image", field =>
          typeof field === "number" && Number.isInteger(field) && field > 0 && field <= maxImageDimension,
        `Use an integer from 1 to ${maxImageDimension}.`, "range");
      }
      check(image, "alt", "/image", field => typeof field === "string", "Expected text.", "type");
      check(image, "dataUrl", "/image", field => {
        if (typeof field !== "string" || field.length > maxImageDataUrlLength || !rasterDataUrl.test(field)) {
          return false;
        }
        return (field.length - field.indexOf(",") - 1) % 4 === 0;
      }, "Use a PNG, JPEG or WebP base64 data URL of at most 16 MiB.");
    }
  }

  if (Object.hasOwn(root, "style")) {
    const style = object(
      root.style, "/style", ["theme", "layout"],
      ["author", "badgeSize", "exportScale", "showLeaders", "showEvidence", "showFooter"],
    );
    if (style) {
      choice(style, "theme", "/style", themes);
      choice(style, "layout", "/style", layouts);
      check(style, "author", "/style", field => typeof field === "string" && field.length <= 120,
        "Use up to 120 characters for author metadata.");
      choice(style, "badgeSize", "/style", badgeSizes);
      check(style, "exportScale", "/style",
        field => typeof field === "number" && (exportScales as readonly number[]).includes(field),
        "Choose 1, 2, or 3 for export scale.");
      for (const flag of ["showLeaders", "showEvidence", "showFooter"]) {
        check(style, flag, "/style", field => typeof field === "boolean", "Expected true or false.", "type");
      }
    }
  }

  const ids = new Set<string>();
  if (Array.isArray(root.marks)) {
    for (const [index, input] of root.marks.entries()) {
      const path = "/marks/" + index;
      const mark = object(input, path, ["id", "verdict", "region", "what", "principle", "why"],
        ["try", "evidence"]);
      if (!mark) continue;
      check(mark, "id", path, nonblank, "Enter a mark ID.");
      if (nonblank(mark.id)) {
        if (ids.has(mark.id)) add("duplicate", path + "/id", "Mark IDs must be unique.");
        ids.add(mark.id);
      }
      choice(mark, "verdict", path, verdicts);
      check(mark, "what", path, nonblank, "Describe the observation.");
      check(mark, "principle", path, isPrincipleId, "Choose a listed principle or custom.");
      check(mark, "why", path, nonblank, "Explain the effect on the person using the design.");
      check(mark, "try", path, nonblank, "Describe a change to try.");
      if (mark.verdict === "bad" && !Object.hasOwn(mark, "try")) {
        add("required", path + "/try", "Suggest a change for a Bad mark.");
      }
      if (Object.hasOwn(mark, "region")) {
        const regionPath = path + "/region";
        const region = object(mark.region, regionPath, ["x", "y", "w", "h"]);
        if (region) {
          const { x, y, w, h } = region;
          for (const key of ["x", "y", "w", "h"]) {
            check(region, key, regionPath, unit, "Use a number from 0 to 1.", "range");
          }
          if (unit(x) && unit(y) && unit(w) && unit(h) && !regionFits({ x, y, w, h })) {
            add("range", regionPath, "Keep the entire region inside the image.");
          }
        }
      }
      if (Object.hasOwn(mark, "evidence")) {
        const evidencePath = path + "/evidence";
        const evidence = object(mark.evidence, evidencePath, ["kind", "value"]);
        if (evidence) {
          choice(evidence, "kind", evidencePath, evidenceKinds);
          check(evidence, "value", evidencePath, nonblank, "Enter the measured evidence.");
        }
      }
    }
  } else if (Object.hasOwn(root, "marks")) {
    add("type", "/marks", "Expected an array of marks.");
  }

  return errors.length ? { ok: false, errors } : { ok: true, doc: value as Doc };
}
