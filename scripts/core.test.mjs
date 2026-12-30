// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { badgePlacer } from "../src/render/badges.ts";
import { compareContrast, contrastRatio, relativeLuminance } from "../src/core/contrast.ts";
import { principles, searchPrinciples } from "../src/core/principles.ts";
import { imageDataUrlPattern, maxImageDataUrlLength, parseDocument, validateDocument } from "../src/core/validation.ts";

function documentFixture() {
  return {
    format: "good-design-reasons",
    version: 1,
    title: "Find the crossing",
    image: {
      width: 800, height: 600, alt: "A ferry timetable",
      dataUrl: "data:image/png;base64,iVBORw0KGgo=",
    },
    marks: [{
      id: "1", verdict: "bad", region: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
      what: "The departure time is light gray.", principle: "contrast",
      why: "Riders may miss the departure time.", try: "Darken the text.",
      evidence: { kind: "contrast", value: "2.85:1" },
    }],
    style: { theme: "light", layout: "side" },
  };
}

test("version 1 accepts a JSON round trip, a document without embedded image bytes and a point mark", () => {
  const doc = documentFixture();
  assert.deepEqual(parseDocument(JSON.stringify(doc)), { ok: true, doc });
  delete doc.image.dataUrl;
  doc.marks[0] = {
    ...doc.marks[0], verdict: "depends", principle: "custom", region: { x: 1, y: 1, w: 0, h: 0 },
  };
  delete doc.marks[0].try;
  assert.deepEqual(validateDocument(doc), { ok: true, doc });
  doc.marks = [];
  assert.ok(validateDocument(doc).ok);
});

test("validation reports structured paths for invalid documents", () => {
  const doc = documentFixture();
  doc.version = 2;
  doc.image.width = 1.5;
  doc.image.dataUrl = "data:image/svg+xml;base64,PHN2Zz4=";
  const mark = doc.marks[0];
  mark.region = { x: 0.9, y: 0, w: 0.2, h: 0.1 };
  mark.principle = "unknown";
  mark.why = "   ";
  delete mark.try;
  doc.marks.push({ ...mark, "a/b~": true, try: " " });
  const result = validateDocument(doc);
  assert.equal(result.ok, false);
  const failures = result.errors.map(({ code, path, message }) => {
    assert.ok(message);
    return [code, path];
  });
  for (const failure of [
    ["value", "/version"], ["range", "/image/width"], ["value", "/image/dataUrl"],
    ["range", "/marks/0/region"], ["value", "/marks/0/principle"],
    ["value", "/marks/0/why"], ["required", "/marks/0/try"],
    ["duplicate", "/marks/1/id"], ["unknown", "/marks/1/a~1b~0"], ["value", "/marks/1/try"],
  ]) assert.ok(failures.some(entry => entry[0] === failure[0] && entry[1] === failure[1]), failure.join(" "));
  assert.equal(parseDocument("{").errors[0].code, "json");
  assert.equal(validateDocument(null).errors[0].path, "");
  assert.equal(validateDocument({}).errors[0].code, "required");
});

test("data URLs reject wrong types, invalid lengths, trailing whitespace and remote images", () => {
  const doc = documentFixture();
  for (const mime of ["png", "jpeg", "webp"]) {
    doc.image.dataUrl = `data:image/${mime};base64,AAAA`;
    assert.ok(validateDocument(doc).ok);
  }
  for (const url of [
    "https://example.org/image.png", "data:image/png;base64,AAA",
    "data:image/png;base64,AA==\n", "data:image/png;base64," + "A".repeat(maxImageDataUrlLength),
  ]) {
    doc.image.dataUrl = url;
    assert.deepEqual(validateDocument(doc).errors.map(error => error.path), ["/image/dataUrl"]);
  }
});

test("catalog has 24 searchable sourced principles and schema uses the same IDs", () => {
  const schema = JSON.parse(readFileSync(new URL("../schema/document-v1.schema.json", import.meta.url)));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  const ids = principles.map(entry => entry.id);
  assert.equal(new Set(ids).size, 24);
  assert.deepEqual(schema.$defs.mark.properties.principle.enum, [...ids, "custom"]);
  assert.deepEqual(schema.$defs.mark.then.required, ["try"]);
  assert.equal(schema.properties.image.properties.dataUrl.pattern, imageDataUrlPattern);
  assert.equal(schema.properties.image.properties.dataUrl.maxLength, maxImageDataUrlLength);
  const clauses = new Set();
  for (const entry of principles) {
    assert.ok(entry.explanation.length && entry.limit.length);
    assert.match(entry.source.criterion, /^\d\.\d+\.\d+ /);
    assert.match(entry.source.url, /^https:\/\/www\.w3\.org\/TR\/2024\/REC-WCAG22-20241212\/#[-a-z]+$/);
    assert.equal(entry.source.author, "World Wide Web Consortium");
    assert.equal(entry.source.year, 2024);
    clauses.add(entry.source.url);
  }
  assert.equal(clauses.size, 24);
  assert.equal(searchPrinciples("  TARGET size ")[0].id, "target-size");
  assert.equal(searchPrinciples(" ").length, 24);
  assert.deepEqual(searchPrinciples("no matching tokens here"), []);
});

test("WCAG contrast math uses sRGB luminance and the unrounded ratio", () => {
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  assert.equal(contrastRatio(black, white), 21);
  assert.equal(contrastRatio(white, white), 1);
  assert.equal(contrastRatio(white, black), 21);
  assert.equal(relativeLuminance([255, 0, 0]), 0.2126);
  assert.ok(Math.abs(relativeLuminance([10, 0, 0]) - 0.2126 * (10 / 255 / 12.92)) < 1e-12);
  assert.equal(contrastRatio([153, 153, 153], white).toFixed(2), "2.85");
  assert.equal(contrastRatio([51, 51, 51], white).toFixed(2), "12.63");
  const compare = compareContrast([118.67, 118.67, 118.67], white, "normal-text");
  assert.equal(compare.ratio.toFixed(2), "4.50");
  assert.equal(compare.meetsMinimum, false);
  assert.match(compare.note, /Antialiasing/);
  assert.equal(compareContrast([119, 119, 119], white, "large-text").minimum, 3);
  assert.equal(compareContrast([119, 119, 119], white, "non-text").criterion, "1.4.11");
  assert.throws(() => relativeLuminance([Infinity, 0, 0]), RangeError);
});

test("number badges near the same point use nearby clear space", () => {
  const place = badgePlacer({ x: 0, y: 0, width: 160, height: 100 });
  const point = { x: 80, y: 50, width: 0, height: 0 };
  const badges = Array.from({ length: 5 }, () => place(point, 20, 20));
  for (const [index, badge] of badges.entries()) {
    assert.ok(badge.x >= 0 && badge.y >= 0 && badge.x + badge.width <= 160 && badge.y + badge.height <= 100);
    for (const other of badges.slice(index + 1)) {
      assert.ok(badge.x + badge.width <= other.x || other.x + other.width <= badge.x ||
        badge.y + badge.height <= other.y || other.y + other.height <= badge.y);
    }
  }
});
