// SPDX-License-Identifier: MIT

import { compareContrast } from "../core/contrast.ts";
import type { RGB } from "../core/contrast.ts";
import type { Doc, Mark } from "../core/document.ts";
import { workspace } from "../core/workspace.ts";
import type { Workspace } from "../core/workspace.ts";
import { canvasContext } from "./raster.ts";

export const sizeMeasurementNote = "Approximate from screenshot pixels; verify hit area in code.";

function hex(rgb: RGB) {
  return "#" + rgb.map(channel => channel.toString(16).padStart(2, "0")).join("");
}

function contrastEvidence(fg: RGB, bg: RGB, use: "normal-text" | "large-text" | "non-text" = "normal-text"): Mark["evidence"] {
  const result = compareContrast(fg, bg, use);
  return {
    kind: "contrast",
    value: `${hex(fg)} / ${hex(bg)}: ${result.ratio.toFixed(2)}:1. ${result.meetsMinimum ? "Meets" : "Below"} ${result.minimum}:1 (WCAG ${result.criterion}). ${result.note}`,
  };
}

function sizeEvidence(w: number, h: number, scale = 1): Mark["evidence"] {
  return {
    kind: "size",
    value: `${(w / scale).toFixed(1)} × ${(h / scale).toFixed(1)} CSS px at ${scale} image px per CSS px. ${sizeMeasurementNote}`,
  };
}

const examples = [
  { title: "A clearer class signup", brand: "Mosskiln Studio", headline: "Reserve a place",
    intro: "Saturday ceramics · 10:30 AM", label: "Email address", detail: "Your name",
    action: "Reserve my place", footer: "Includes clay and firing.", accent: "#235744", paper: "#e7efe6",
    kind: "form", good: "Email keeps a persistent label above a 48 px input.",
    why: "Learners can still verify what the field expects while typing or reviewing.",
    bad: "The name field uses a pale placeholder as its only label.",
    impact: "Once the learner types, the label vanishes and low contrast makes it harder to scan beforehand.",
    change: "Place a persistent dark “Your name” label above the field." },
  { title: "The last ferry crossing", brand: "Reedloop Ferry", headline: "West Quay departures",
    intro: "Friday service · Pier 2", label: "Next crossing", value: "15:20 · Today", detail: "Last crossing · 21:40",
    action: "View timetable", footer: "Bicycles welcome.", accent: "#344e76", paper: "#e7edf5",
    kind: "schedule", good: "The next crossing has a descriptive label.", why: "Riders can recognize the information they need before reading the details.",
    bad: "The last crossing is shown in pale gray.", impact: "Riders may miss their final trip when they struggle to distinguish the text.",
    change: "Darken the departure time to #26332e on #f4f4ef and verify contrast." },
  { title: "A trail worth saving", brand: "Sedgepath Walks", headline: "Plan a marsh walk",
    intro: "Three short walks near the coast", label: "Alder Bend · 2 km", value: "40–55 minutes", detail: "Conditions after rain",
    action: "View walking routes", footer: "Start at the river gate.", accent: "#654525", paper: "#f0e9db",
    kind: "schedule", good: "The route name and distance are shown together.", why: "Walkers can compare routes without looking in another section.",
    bad: "The conditions note has low contrast.", impact: "A walker may skip information needed to choose a suitable route.",
    change: "Use a darker text color for the conditions note." },
  { title: "Choose a tool to borrow", brand: "Birchbolt Library", headline: "Collect your tool",
    intro: "Workshop lending · North desk", label: "Membership number", detail: "Collection time",
    action: "Confirm collection", footer: "Return tools within three days.", accent: "#594b77", paper: "#ede9f1",
    kind: "form", good: "The membership field keeps its label visible.", why: "Borrowers can check which identifier the form asks for at any time.",
    bad: "The time field only names its purpose inside the input.", impact: "Borrowers can lose the context after entering a value.",
    change: "Add a label and show a time format example." },
  { title: "Read the pickup details", brand: "Tern & Thistle", headline: "Your market pickup",
    intro: "Order is ready · Saturday morning", label: "Pickup location", value: "Stall 08 · East aisle", detail: "Bring a bag for the produce",
    action: "Review pickup details", footer: "Market stall 08.", accent: "#315c61", paper: "#e1edeb",
    kind: "schedule", good: "The pickup location has a specific heading.", why: "Shoppers can scan directly to the detail they need on the way to the market.",
    bad: "The bag reminder is pale gray.", impact: "Shoppers with low vision may miss it in a bright environment.",
    change: "Use stronger contrast for the reminder." },
  { title: "Send a reading request", brand: "Bracken Reading Room", headline: "Request a reading seat",
    intro: "Open study · Tuesday to Saturday", label: "Contact email", detail: "Access requirements",
    action: "Send my request", footer: "We reply during opening hours.", accent: "#70463a", paper: "#f3e9e3",
    kind: "form", good: "The contact field uses a visible label.", why: "Readers can see which address will be used for the reply.",
    bad: "The access field label disappears on entry.", impact: "Readers may find it harder to review whether they provided the right information.",
    change: "Keep the access requirements label above the input." },
] as const;

export const exampleNames = [...examples.map(example => example.brand), "Reedloop Ferry · Before & after"];
export const comparisonExampleIndex = examples.length;

function preferredTheme(): Doc["style"]["theme"] {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const exampleScale = 4;
const exampleLogicalW = 780;
const exampleLogicalH = 565;

type ExamplePainter = (ctx: CanvasRenderingContext2D) => void;
const examplePaints = new WeakMap<Doc["image"], ExamplePainter>();

function exampleImage(alt: string, draw: ExamplePainter): Doc["image"] {
  const canvas = document.createElement("canvas");
  canvas.width = exampleLogicalW * exampleScale;
  canvas.height = exampleLogicalH * exampleScale;
  const ctx = canvasContext(canvas);
  ctx.scale(exampleScale, exampleScale);
  draw(ctx);
  const image = { width: canvas.width, height: canvas.height, alt, dataUrl: canvas.toDataURL() };
  examplePaints.set(image, draw);
  return image;
}

export function paintNativeExample(
  ctx: CanvasRenderingContext2D, image: Doc["image"], width: number, height: number,
): boolean {
  const draw = examplePaints.get(image);
  if (!draw) return false;
  ctx.save();
  ctx.scale(width / exampleLogicalW, height / exampleLogicalH);
  draw(ctx);
  ctx.restore();
  return true;
}

function exampleAlt(entry: typeof examples[number]) {
  return entry.brand + ". " + entry.headline + ".";
}

/** Restore the original painter only for an exact match to a generated image. */
export function restoreNativeExample(image: Doc["image"]) {
  if (image.width !== exampleLogicalW * exampleScale || image.height !== exampleLogicalH * exampleScale ||
    !image.dataUrl) return;
  const entry = examples.find(candidate => exampleAlt(candidate) === image.alt);
  let draw: ExamplePainter;
  if (entry) draw = ctx => drawSignup(ctx, entry);
  else if (image.alt === "Reedloop Ferry timetable before redesign.") draw = ctx => drawFerryScreen(ctx, false);
  else if (image.alt === "Reedloop Ferry timetable after redesign.") draw = ctx => drawFerryScreen(ctx, true);
  else return;
  if (exampleImage(image.alt, draw).dataUrl === image.dataUrl) examplePaints.set(image, draw);
}

function drawSignup(ctx: CanvasRenderingContext2D, entry: typeof examples[number]) {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const text = (x: number, y: number, label: string, font: string, color = "#202c2a") => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(label, x, y);
  };

  const detailRgb: RGB = entry.kind === "form" ? [136, 142, 137] : [150, 154, 147];
  const fieldBgRgb: RGB = [244, 244, 239];

  rect(0, 0, exampleLogicalW, exampleLogicalH, entry.paper);
  rect(75, 47, 630, 471, "#fffdf8");
  rect(75, 47, 630, 5, entry.accent);
  rect(106, 82, 11, 11, entry.accent);
  text(128, 94, entry.brand.toUpperCase(), "bold 17px system-ui", entry.accent);
  text(106, 163, entry.headline, "bold 42px Georgia");
  text(107, 201, entry.intro, "19px system-ui", "#4e5752");
  text(107, 256, entry.label, "bold 19px system-ui");
  rect(107, 267, 566, 48, "#eaece6");
  if (entry.kind === "schedule") text(121, 298, entry.value, "19px system-ui", entry.accent);
  rect(107, 330, 566, 48, hex(fieldBgRgb));
  text(121, 360, entry.detail, "19px system-ui", hex(detailRgb));
  rect(107, 409, 265, 48, entry.accent);
  text(122, 439, entry.action, "bold 17px system-ui", "#ffffff");
  text(108, 490, entry.footer, "16px system-ui", "#4e5752");

}

export function exampleDocument(index: number): Doc {
  const entry = examples[index] ?? examples[0];
  const detailRgb: RGB = entry.kind === "form" ? [136, 142, 137] : [150, 154, 147];
  const fieldBgRgb: RGB = [244, 244, 239];
  const marks: Mark[] = [
    {
      id: "example-good", verdict: "good", region: { x: 102 / exampleLogicalW, y: 231 / exampleLogicalH, w: 578 / exampleLogicalW, h: 89 / exampleLogicalH },
      what: entry.good, principle: entry.kind === "form" ? "input-labels" : "grouping", why: entry.why,
      ...(index === 0 ? { evidence: sizeEvidence(566 * exampleScale, 48 * exampleScale, exampleScale) } : {}),
    },
    {
      id: "example-bad", verdict: "bad", region: { x: 102 / exampleLogicalW, y: 326 / exampleLogicalH, w: 578 / exampleLogicalW, h: 57 / exampleLogicalH },
      what: entry.bad, principle: entry.kind === "form" ? "input-labels" : "contrast", why: entry.impact, try: entry.change,
      evidence: contrastEvidence(detailRgb, fieldBgRgb, "normal-text"),
    },
  ];

  return {
    format: "good-design-reasons", version: 1, title: entry.title,
    image: exampleImage(exampleAlt(entry), ctx => drawSignup(ctx, entry)),
    marks, style: { theme: preferredTheme(), layout: "side" },
  };
}

function drawFerryScreen(ctx: CanvasRenderingContext2D, improved: boolean) {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const text = (x: number, y: number, label: string, font: string, color = "#202c2a") => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(label, x, y);
  };

  const accent = "#2c4a70";
  rect(0, 0, exampleLogicalW, exampleLogicalH, "#e7edf5");
  rect(75, 47, 630, 471, "#fffdf8");
  rect(75, 47, 630, 5, accent);
  rect(106, 82, 11, 11, accent);
  text(128, 94, "REEDLOOP FERRY", "bold 17px system-ui", accent);
  text(106, 160, "West Quay departures", "bold 40px Georgia", "#1e2730");
  text(107, 196, "Friday service · Pier 2", "19px system-ui", "#4e5752");
  text(107, 248, "Next crossing", "bold 18px system-ui", "#1e2730");
  rect(107, 260, 566, 48, "#eaece6");
  text(121, 291, "15:20 · Today", "bold 19px system-ui", accent);

  rect(107, 326, 566, 52, "#f4f4ef");
  if (improved) {
    text(121, 359, "Last crossing · 21:40", "bold 19px system-ui", "#26332e");
    rect(468, 330, 196, 44, accent);
    text(493, 358, "Fare & pier info", "bold 16px system-ui", "#ffffff");
  } else {
    text(121, 359, "Last crossing · 21:40", "19px system-ui", "#969a93");
    rect(636, 342, 20, 20, "#d7dce2");
    text(643, 357, "i", "bold 14px system-ui", "#4f5b66");
  }

  rect(107, 412, 265, 48, accent);
  text(128, 442, "View full timetable", "bold 17px system-ui", "#ffffff");
  text(108, 492, "Bicycles welcome on all crossings.", "16px system-ui", "#4e5752");
}

export function comparisonExampleWorkspace(): Workspace {
  const theme = preferredTheme();
  const fieldBg: RGB = [244, 244, 239];
  const paleText: RGB = [150, 154, 147];
  const darkText: RGB = [38, 51, 46];

  const before: Doc = {
    format: "good-design-reasons",
    version: 1,
    title: "Can riders spot the last ferry?",
    image: exampleImage("Reedloop Ferry timetable before redesign.", ctx => drawFerryScreen(ctx, false)),
    marks: [
      {
        id: "ferry-before-contrast",
        verdict: "bad",
        region: { x: 112 / exampleLogicalW, y: 332 / exampleLogicalH, w: 278 / exampleLogicalW, h: 40 / exampleLogicalH },
        what: "The final crossing time is set in pale gray on off-white.",
        principle: "contrast",
        why: "Riders checking the timetable outdoors or with low vision can miss the last boat home.",
        try: "Darken the final crossing text to #26332e on #f4f4ef.",
        evidence: contrastEvidence(paleText, fieldBg, "normal-text"),
      },
      {
        id: "ferry-before-target",
        verdict: "bad",
        region: { x: 636 / exampleLogicalW, y: 342 / exampleLogicalH, w: 20 / exampleLogicalW, h: 20 / exampleLogicalH },
        what: "The fare-info control is drawn as a 20 × 20 square.",
        principle: "target-size",
        why: "Small touch targets increase mis-taps for riders checking schedules on the move.",
        try: "Replace the icon with a labeled button at least 44 px tall.",
        evidence: sizeEvidence(20 * exampleScale, 20 * exampleScale, exampleScale),
      },
    ],
    style: { theme, layout: "cards" },
  };

  const after: Doc = {
    format: "good-design-reasons",
    version: 1,
    title: "High-contrast time and a 44 px action",
    image: exampleImage("Reedloop Ferry timetable after redesign.", ctx => drawFerryScreen(ctx, true)),
    marks: [
      {
        id: "ferry-after-contrast",
        verdict: "good",
        region: { x: 112 / exampleLogicalW, y: 332 / exampleLogicalH, w: 278 / exampleLogicalW, h: 40 / exampleLogicalH },
        what: "The last crossing uses dark ink and medium emphasis.",
        principle: "contrast",
        why: "The final departure stands out clearly at a glance, even in bright daylight.",
        evidence: contrastEvidence(darkText, fieldBg, "normal-text"),
      },
      {
        id: "ferry-after-target",
        verdict: "good",
        region: { x: 468 / exampleLogicalW, y: 330 / exampleLogicalH, w: 196 / exampleLogicalW, h: 44 / exampleLogicalH },
        what: "Fare and pier details now use a 196 × 44 labeled button.",
        principle: "target-size",
        why: "Riders can recognize what the control opens and tap it reliably with one hand.",
        evidence: sizeEvidence(196 * exampleScale, 44 * exampleScale, exampleScale),
      },
    ],
    style: { theme, layout: "cards" },
  };

  return workspace(before, after);
}
