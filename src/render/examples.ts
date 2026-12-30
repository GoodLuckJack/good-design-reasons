// SPDX-License-Identifier: MIT

import type { Doc, Mark } from "../core/document.ts";
import { canvasContext } from "./raster.ts";

const examples = [
  { title: "A clearer class signup", brand: "Mosskiln Studio", headline: "Reserve a place",
    intro: "Saturday ceramics · 10:30 AM", label: "Email address", detail: "Your name",
    action: "Reserve my place", footer: "Includes clay and firing.", accent: "#235744", paper: "#e7efe6",
    kind: "form", good: "Email has a label above the field.",
    why: "Learners can still identify the field while typing.",
    bad: "The name field relies on a placeholder.", impact: "When it clears, people revisiting the form may forget what belongs there.",
    change: "Place a persistent “Your name” label above the field." },
  { title: "The last ferry crossing", brand: "Reedloop Ferry", headline: "West Quay departures",
    intro: "Friday service · Pier 2", label: "Next crossing", value: "15:20 · Today", detail: "Last crossing · 21:40",
    action: "View timetable", footer: "Bicycles welcome.", accent: "#344e76", paper: "#e7edf5",
    kind: "schedule", good: "The next crossing has a descriptive label.", why: "Riders can recognize the information they need before reading the details.",
    bad: "The last crossing is shown in pale gray.", impact: "Riders may miss their final trip when they struggle to distinguish the text.",
    change: "Darken the departure time and check its contrast." },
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

export const exampleNames = examples.map(example => example.brand);

export function exampleDocument(index: number): Doc {
  const entry = examples[index];
  const canvas = document.createElement("canvas");
  canvas.width = 780;
  canvas.height = 565;
  const ctx = canvasContext(canvas);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const text = (x: number, y: number, label: string, font: string, color = "#202c2a") => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(label, x, y);
  };

  rect(0, 0, 780, 565, entry.paper);
  rect(75, 47, 630, 471, "#fffdf8");
  rect(75, 47, 630, 5, entry.accent);
  rect(106, 82, 11, 11, entry.accent);
  text(128, 94, entry.brand.toUpperCase(), "bold 17px system-ui", entry.accent);
  text(106, 163, entry.headline, "bold 42px Georgia");
  text(107, 201, entry.intro, "19px system-ui", "#4e5752");
  text(107, 256, entry.label, "bold 19px system-ui");
  rect(107, 267, 566, 48, "#eaece6");
  if (entry.kind === "schedule") text(121, 298, entry.value, "19px system-ui", entry.accent);
  rect(107, 330, 566, 48, "#f4f4ef");
  text(121, 360, entry.detail, "19px system-ui", entry.kind === "form" ? "#56605b" : "#969a93");
  rect(107, 409, 265, 48, entry.accent);
  text(122, 439, entry.action, "bold 17px system-ui", "#ffffff");
  text(108, 490, entry.footer, "16px system-ui", "#4e5752");

  const marks: Mark[] = [
    { id: "example-good", verdict: "good", region: { x: 102 / 780, y: 231 / 565, w: 578 / 780, h: 89 / 565 },
      what: entry.good, principle: entry.kind === "form" ? "input-labels" : "grouping", why: entry.why },
    { id: "example-bad", verdict: "bad", region: { x: 102 / 780, y: 326 / 565, w: 578 / 780, h: 57 / 565 },
      what: entry.bad, principle: entry.kind === "form" ? "input-labels" : "contrast", why: entry.impact, try: entry.change },
  ];

  return {
    format: "good-design-reasons", version: 1, title: entry.title,
    image: { width: 780, height: 565, alt: entry.brand + ". " + entry.headline + ".", dataUrl: canvas.toDataURL() },
    marks, style: { theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", layout: "side" },
  };
}
