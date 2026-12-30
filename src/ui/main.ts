// SPDX-License-Identifier: MIT

import type { Doc, Mark, Region } from "../core/document.ts";
import { compareContrast } from "../core/contrast.ts";
import type { ContrastUse, RGB } from "../core/contrast.ts";
import { isPrincipleId, principles, searchPrinciples } from "../core/principles.ts";
import { validateDocument } from "../core/validation.ts";
import { createHistory, parseWorkspace, workspace } from "../core/workspace.ts";
import type { Workspace } from "../core/workspace.ts";
import {
  comparisonExampleIndex, comparisonExampleWorkspace, exampleDocument, exampleNames, sizeMeasurementNote,
} from "../render/examples.ts";
import { sanitizeEmbeddedImage, sanitizeRaster } from "../render/raster.ts";
import { createStage, verdictStyle } from "../render/stage.ts";
import { copyFigurePng, exportFigure } from "../render/export.ts";
import { createScene, drawScene } from "../render/scene.ts";
import { readLocal, writeLocal } from "./storage.ts";

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => byId<HTMLInputElement>(id);
const select = (id: string) => byId<HTMLSelectElement>(id);
const button = (id: string) => byId<HTMLButtonElement>(id);
const form = byId<HTMLFormElement>("mark-form");
const status = byId("status");
const notes = byId("notes");
const panels = byId("panels");
const file = input("file");
const formError = byId("form-error");
const query = input("principle-query");
const principle = select("principle");
const coordinates = ["x", "y", "w", "h"] as const;
const regionLabels = ["Left (%)", "Top (%)", "Width (%)", "Height (%)"];
const defaultRegion = { x: 0.5, y: 0.5, w: 0, h: 0 };
const initial = () => workspace(exampleDocument(0));
const journal = createHistory(initial());

let side: "before" | "after" = "before";
let verdictFilter = "all";
const filters = byId("workspace").querySelectorAll<HTMLButtonElement>("[data-filter]");
filters.forEach(control => {
  control.onclick = () => {
    verdictFilter = control.dataset.filter ?? "all";
    renderNotes();
  };
});
let editing: Mark | undefined;
let exactRegion = defaultRegion;
let evidence: Mark["evidence"];
let pickCount: number | undefined;
let changed = false;
let writes: Promise<unknown> = Promise.resolve();
let draftReturn: HTMLElement | undefined;
let stageRepainters: Array<() => void> = [];

const current = () => journal.current;
const active = () => current()[side] ?? current().before;
const post = (message: string) => { status.textContent = message; };
const humanError = (error: unknown) => error instanceof Error ? error.message : String(error);
const repaintStages = () => { for (const repaint of stageRepainters) repaint(); };

for (const [index, name] of exampleNames.entries()) select("examples").add(new Option(name, String(index)));
select("examples").add(new Option("Current design", "", true, false), 0);
select("examples").value = "0";

for (const [index, key] of coordinates.entries()) {
  const label = document.createElement("label");
  label.textContent = regionLabels[index];
  const field = document.createElement("input");
  field.id = "region-" + key;
  field.type = "number";
  field.min = "0";
  field.max = "100";
  field.step = "any";
  field.oninput = () => repaintStages();
  label.append(field);
  byId("region-fields").append(label);
}

function saveOnDevice(value: Workspace | null) {
  const saved = writes.then(() => writeLocal(value)).then(() => true, () => {
    post(value ? "Local storage is unavailable. Export JSON to keep your work." :
      "The browser could not delete its saved data.");
    return false;
  });
  writes = saved;
  return saved;
}

function finishDraft(focus: boolean) {
  form.hidden = true;
  editing = undefined;
  pickCount = undefined;
  evidence = undefined;
  button("contrast").setAttribute("aria-pressed", "false");
  repaintStages();
  renderNotes();
  if (focus) (draftReturn?.isConnected ? draftReturn : button("new-mark")).focus();
}

function replace(value: Workspace, message: string) {
  changed = true;
  journal.commit(value);
  if (!value.after) side = "before";
  finishDraft(false);
  paint();
  post(message);
  void saveOnDevice(value);
}

function changeFigure(patch: Partial<Doc>, message: string) {
  replace({ ...current(), [side]: { ...active(), ...patch } }, message);
}

function changeStyle(patch: Partial<Doc["style"]>, message: string) {
  const nextStyle = { ...active().style, ...patch };
  if (!nextStyle.author) delete nextStyle.author;
  changeFigure({ style: nextStyle }, message);
}

function renderNotes() {
  notes.replaceChildren();
  const doc = active();
  byId("notes-heading").textContent = current().after ?
    (side === "before" ? "Before critique" : "After critique") : "Design critique";
  let visible = 0;
  filters.forEach(control => {
    control.setAttribute("aria-pressed", String(control.dataset.filter === verdictFilter));
  });
  doc.marks.forEach((mark, index) => {
    if (verdictFilter !== "all" && mark.verdict !== verdictFilter) return;
    visible++;
    const item = document.createElement("li");
    item.className = "note " + mark.verdict + (editing?.id === mark.id ? " active" : "");
    const head = document.createElement("div");
    head.className = "note-head";
    const label = document.createElement("strong");
    const style = verdictStyle[mark.verdict];
    const number = document.createElement("span");
    number.className = "note-number";
    number.textContent = String(index + 1).padStart(2, "0");
    label.append(number, `${style.icon} ${style.label}`);
    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", "Edit mark " + (index + 1));
    edit.onclick = () => startDraft(mark.region, mark, edit);
    head.append(label, edit);
    const fields = document.createElement("dl");
    const entry = principles.find(candidate => candidate.id === mark.principle);
    const rows: Array<[string, string | undefined]> = [
      ["What", mark.what], ["Why", `${entry?.name ?? "Custom principle"} · ${mark.why}`],
      ["Try", mark.try], ["Data", mark.evidence?.value],
    ];
    for (const [name, value] of rows) {
      if (!value) continue;
      const term = document.createElement("dt");
      term.textContent = name;
      const description = document.createElement("dd");
      description.textContent = value;
      fields.append(term, description);
    }
    item.append(head, fields);
    notes.append(item);
  });
  byId("mark-count").textContent = verdictFilter === "all" ?
    `${doc.marks.length} ${doc.marks.length === 1 ? "mark" : "marks"}` :
    `${visible} of ${doc.marks.length} marks`;
  if (!visible) {
    const none = document.createElement("li");
    none.className = "empty-notes";
    none.textContent = doc.marks.length ? "No matching marks." : "Add a mark to start your critique.";
    notes.append(none);
  }
}

function showActive() {
  const doc = active();
  const comparison = current().after;
  byId("figure-title").textContent = comparison ? "Before & after" : doc.title;
  byId("figure-alt").textContent = doc.image.alt;
  input("title-edit").value = doc.title;
  input("alt-edit").value = doc.image.alt;
  input("author-edit").value = doc.style.author ?? "";
  select("theme").value = doc.style.theme;
  select("layout").value = doc.style.layout;
  select("badge-size").value = doc.style.badgeSize ?? "medium";
  const exportScale = doc.style.exportScale ?? 2;
  select("export-scale").value = String(exportScale);
  input("show-leaders").checked = doc.style.showLeaders ?? true;
  input("show-evidence").checked = doc.style.showEvidence ?? true;
  input("show-footer").checked = doc.style.showFooter ?? true;
  const pngOption = select("export-format").querySelector<HTMLOptionElement>('option[value="png"]');
  if (pngOption) pngOption.textContent = `PNG ${exportScale}×`;
  panels.querySelectorAll("button[data-side]").forEach(control => {
    control.setAttribute("aria-pressed", String((control as HTMLButtonElement).dataset.side === side));
  });
  renderNotes();
}

function activate(next: typeof side) {
  if (side === next) return;
  const previousPicking = pickCount;
  finishDraft(false);
  pickCount = previousPicking;
  button("contrast").setAttribute("aria-pressed", String(pickCount !== undefined));
  side = next;
  showActive();
}

function paint() {
  const comparison = current().after;
  panels.replaceChildren();
  stageRepainters = [];
  panels.classList.toggle("comparison", Boolean(comparison));
  button("compare").setAttribute("aria-pressed", String(Boolean(comparison)));
  button("undo").disabled = !journal.canUndo;
  button("redo").disabled = !journal.canRedo;
  const choices: Array<[typeof side, Doc]> = [["before", current().before]];
  if (comparison) choices.push(["after", comparison]);
  for (const [position, doc] of choices) {
    const panel = document.createElement("figure");
    panel.className = "panel";
    if (comparison) {
      const caption = document.createElement("figcaption");
      const label = document.createElement("strong");
      label.textContent = (position === "before" ? "Before" : "After") + " · " + doc.title;
      const toggle = document.createElement("button");
      toggle.dataset.side = position;
      toggle.textContent = "Edit " + position;
      toggle.onclick = () => activate(position);
      caption.append(label, toggle);
      panel.append(caption);
    }
    const stage = createStage(
      doc,
      region => {
        if (form.hidden) startDraft(region);
        else {
          exactRegion = region;
          for (const key of coordinates) input("region-" + key).value = String(region[key] * 100);
          if (evidence?.kind === "size") {
            evidence = undefined;
            byId("form-evidence").textContent = "";
          }
          repaintStages();
          post("Mark region updated.");
        }
      },
      sampleColor,
      () => activate(position),
      () => pickCount !== undefined,
      () => post("This image could not be displayed."),
      mark => {
        activate(position);
        startDraft(mark.region, mark);
        post("Editing selected mark.");
      },
      () => (side === position ? editing?.id : undefined),
      () => (!form.hidden && side === position
        ? { region: draftRegion(), verdict: select("verdict").value as Mark["verdict"], editingId: editing?.id }
        : undefined),
    );
    stageRepainters.push(() => stage.paint());
    panel.append(stage.canvas);
    panels.append(panel);
  }
  showActive();
}

function showPrinciple() {
  const guide = byId("principle-guide");
  const entry = principles.find(candidate => candidate.id === principle.value);
  if (!entry) {
    guide.textContent = "Explain the principle in your own words.";
    return;
  }
  const reference = document.createElement("a");
  reference.href = entry.source.url;
  reference.target = "_blank";
  reference.rel = "noopener noreferrer";
  reference.textContent = "WCAG " + entry.source.criterion;
  guide.replaceChildren(entry.explanation + " " + entry.limit + " ", reference);
}

function listPrinciples(selected = principle.value) {
  const matching = searchPrinciples(query.value);
  principle.replaceChildren(new Option("Custom principle", "custom"));
  for (const entry of matching) principle.add(new Option(entry.name, entry.id));
  principle.value = [...principle.options].some(option => option.value === selected) ?
    selected : matching[0]?.id ?? "custom";
  showPrinciple();
}
query.oninput = () => listPrinciples();
principle.onchange = showPrinciple;

function startDraft(region = defaultRegion, mark?: Mark, returnTo?: HTMLElement) {
  exactRegion = region;
  editing = mark;
  evidence = mark?.evidence;
  draftReturn = returnTo ?? button("new-mark");
  byId("form-heading").textContent = mark ? "Edit mark" : "New mark";
  form.hidden = false;
  formError.textContent = "";
  button("remove").hidden = !mark;
  select("verdict").value = mark?.verdict ?? "good";
  input("what").value = mark?.what ?? "";
  input("why").value = mark?.why ?? "";
  input("try").value = mark?.try ?? "";
  input("try").required = mark?.verdict === "bad";
  query.value = "";
  listPrinciples(mark?.principle ?? "custom");
  for (const key of coordinates) input("region-" + key).value = String(region[key] * 100);
  byId<HTMLDetailsElement>("region-settings").open = !mark && region === defaultRegion;
  byId("form-evidence").textContent = evidence?.value ?? "";
  repaintStages();
  renderNotes();
  select("verdict").focus();
}

function draftRegion(): Region {
  if (form.hidden) return defaultRegion;
  const region = { ...exactRegion };
  for (const key of coordinates) {
    const field = input("region-" + key);
    if (Number.isFinite(field.valueAsNumber) && field.valueAsNumber !== exactRegion[key] * 100) {
      region[key] = Math.min(1, Math.max(0, field.valueAsNumber / 100));
    }
  }
  return region;
}

form.onsubmit = event => {
  event.preventDefault();
  const verdict = select("verdict").value as Mark["verdict"];
  const suggestion = input("try").value.trim();
  const id = editing?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(3)), bit => bit.toString(36)).join("-");
  const mark: Mark = {
    id, verdict, region: draftRegion(), what: input("what").value.trim(),
    principle: isPrincipleId(principle.value) ? principle.value : "custom",
    why: input("why").value.trim(),
    ...(suggestion ? { try: suggestion } : {}), ...(evidence ? { evidence } : {}),
  };
  const marks = editing ? active().marks.map(item => item.id === id ? mark : item) : [...active().marks, mark];
  const result = validateDocument({ ...active(), marks });
  if (!result.ok) {
    const error = result.errors[0];
    formError.textContent = error.message;
    const key = error.path.split("/")[3];
    if (["what", "why", "try", "verdict"].includes(key)) byId(key).focus();
    else if (key === "region") {
      byId<HTMLDetailsElement>("region-settings").open = true;
      byId("region-x").focus();
    }
    return;
  }
  if (verdictFilter !== "all" && verdictFilter !== verdict) verdictFilter = "all";
  changeFigure({ marks }, "Mark saved.");
  button("new-mark").focus();
};

button("new-mark").onclick = () => startDraft();
button("cancel").onclick = () => finishDraft(true);
button("remove").onclick = () => {
  const id = editing?.id;
  changeFigure({ marks: active().marks.filter(mark => mark.id !== id) }, "Mark removed. Undo can restore it.");
  button("new-mark").focus();
};
select("verdict").onchange = () => {
  input("try").required = select("verdict").value === "bad";
  repaintStages();
};

function moveHistory(direction: "undo" | "redo") {
  journal[direction]();
  if (!current().after) side = "before";
  finishDraft(false);
  paint();
  post(direction === "undo" ? "Undid the last change." : "Restored the last change.");
  void saveOnDevice(current());
}
button("undo").onclick = () => moveHistory("undo");
button("redo").onclick = () => moveHistory("redo");
button("compare").onclick = () => {
  if (current().after) {
    side = "before";
    replace(workspace(current().before), "Comparison closed. Undo can restore the after figure.");
  } else {
    const base = current().before;
    side = "after";
    replace(workspace(base, { ...base, marks: [] }),
      "After figure added. Open another image to replace it.");
  }
};

select("examples").onchange = () => {
  const selected = select("examples").value;
  if (selected === "") return;
  const index = Number(selected);
  if (index === comparisonExampleIndex) {
    side = "before";
    replace(comparisonExampleWorkspace(), "Before & after example opened.");
    return;
  }
  if (current().after) replace({ ...current(), [side]: exampleDocument(index) }, "Example opened.");
  else replace(workspace(exampleDocument(index)), "Example opened.");
};

button("open").onclick = () => file.click();
file.onchange = () => {
  const chosen = file.files?.[0];
  file.value = "";
  if (chosen) void openFile(chosen);
};
let opening = false;
let deleting = false;
async function openFile(chosen: File) {
  if (opening || deleting) return;
  opening = true;
  const target = side;
  const original = current();
  post("Opening locally…");
  try {
    if (/\.json$/i.test(chosen.name) || chosen.type === "application/json") {
      if (chosen.size > 40 * 1024 * 1024) throw new Error("Choose a JSON file up to 40 MB.");
      const parsed = parseWorkspace(JSON.parse(await chosen.text()));
      const sanitize = async (doc: Doc) => ({ ...doc, image: await sanitizeEmbeddedImage(doc.image) });
      const opened = workspace(await sanitize(parsed.before), parsed.after ? await sanitize(parsed.after) : undefined);
      if (deleting || original !== current()) throw new Error("The figure changed while opening. Try again.");
      side = "before";
      replace(opened, "Figure opened.");
    } else {
      const title = chosen.name.replace(/\.[^.]+$/, "").trim() || "Untitled design";
      const image = await sanitizeRaster(chosen, title);
      if (deleting || original !== current()) throw new Error("The figure changed while opening. Try again.");
      side = target;
      changeFigure({ image, title, marks: [] }, "Image opened. You can now add marks.");
    }
    select("examples").value = "";
  } catch (error) {
    post("Could not open the file. " + humanError(error));
  } finally {
    opening = false;
  }
}

document.addEventListener("dragover", event => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
document.addEventListener("drop", event => {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  const item = event.dataTransfer.files[0];
  if (item) void openFile(item);
});
document.addEventListener("paste", event => {
  const item = [...(event.clipboardData?.files ?? [])].find(candidate => candidate.type.startsWith("image/"));
  if (!item) return;
  event.preventDefault();
  void openFile(item);
});

input("title-edit").onchange = () => {
  const title = input("title-edit").value.trim();
  if (title && title !== active().title) changeFigure({ title }, "Figure title updated.");
  else input("title-edit").value = active().title;
};
input("alt-edit").onchange = () => {
  if (input("alt-edit").value !== active().image.alt) {
    changeFigure({ image: { ...active().image, alt: input("alt-edit").value } }, "Image description updated.");
  }
};
input("author-edit").onchange = () => {
  const author = input("author-edit").value.trim();
  if (author !== (active().style.author ?? "")) {
    changeStyle({ author: author || undefined }, author ? "Author metadata updated." : "Author metadata cleared.");
  }
};
select("theme").onchange = () => changeStyle(
  { theme: select("theme").value as Doc["style"]["theme"] },
  "Export theme updated.",
);
select("layout").onchange = () => changeStyle(
  { layout: select("layout").value as Doc["style"]["layout"] },
  "Export layout updated.",
);
select("badge-size").onchange = () => changeStyle(
  { badgeSize: select("badge-size").value as NonNullable<Doc["style"]["badgeSize"]> },
  "Badge size updated.",
);
select("export-scale").onchange = () => changeStyle(
  { exportScale: Number(select("export-scale").value) as NonNullable<Doc["style"]["exportScale"]> },
  "PNG export resolution updated.",
);
input("show-leaders").onchange = () => changeStyle(
  { showLeaders: input("show-leaders").checked },
  input("show-leaders").checked ? "Leader lines enabled in exports." : "Leader lines hidden in exports.",
);
input("show-evidence").onchange = () => changeStyle(
  { showEvidence: input("show-evidence").checked },
  input("show-evidence").checked ? "Measured evidence shown in exports." : "Measured evidence hidden in exports.",
);
input("show-footer").onchange = () => changeStyle(
  { showFooter: input("show-footer").checked },
  input("show-footer").checked ? "WCAG footer shown in exports." : "WCAG footer hidden in exports.",
);

function applyEvidence(value: NonNullable<Mark["evidence"]>) {
  if (form.hidden) startDraft();
  evidence = value;
  byId("form-evidence").textContent = value.value;
  byId("measurement").textContent = value.value;
}

function hexColor(hex: string): RGB {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error("Enter colors in #rrggbb format.");
  return [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16)) as unknown as RGB;
}
function measureContrast() {
  const a = input("color-a").value.trim();
  const b = input("color-b").value.trim();
  try {
    const result = compareContrast(hexColor(a), hexColor(b), select("contrast-use").value as ContrastUse);
    applyEvidence({ kind: "contrast", value: `${a} / ${b}: ${result.ratio.toFixed(2)}:1. ${result.meetsMinimum ? "Meets" : "Below"} ${result.minimum}:1 (WCAG ${result.criterion}). ${result.note}` });
  } catch (error) {
    byId("measurement").textContent = humanError(error);
  }
}
function sampleColor(color: RGB) {
  if (pickCount === undefined) return;
  const hex = "#" + color.map(value => value.toString(16).padStart(2, "0")).join("");
  input(pickCount === 0 ? "color-a" : "color-b").value = hex;
  if (++pickCount === 2) {
    pickCount = undefined;
    button("contrast").setAttribute("aria-pressed", "false");
    measureContrast();
  } else byId("measurement").textContent = "First color sampled. Select the second color.";
}
button("contrast").onclick = () => {
  byId("evidence-tools").hidden = false;
  pickCount = pickCount === undefined ? 0 : undefined;
  button("contrast").setAttribute("aria-pressed", String(pickCount !== undefined));
  byId("measurement").textContent = pickCount === undefined ?
    "Color sampling stopped." : "Select two points on the image or enter two colors below.";
};
button("size").onclick = () => {
  byId("evidence-tools").hidden = false;
  if (form.hidden) startDraft();
  input("scale").focus();
  byId("measurement").textContent = "Set the image scale, then use a drawn or numeric region.";
};
button("use-colors").onclick = measureContrast;
button("use-size").onclick = () => {
  const scale = input("scale").valueAsNumber;
  const region = draftRegion();
  if (!input("scale").checkValidity() || !Number.isFinite(scale) || scale <= 0 ||
    !Number.isFinite(region.w + region.h) || region.w <= 0 || region.h <= 0) {
    byId("measurement").textContent = "Set a positive scale and a region with width and height.";
    return;
  }
  const { width, height } = active().image;
  applyEvidence({
    kind: "size",
    value: `${(region.w * width / scale).toFixed(1)} × ${(region.h * height / scale).toFixed(1)} CSS px at ${scale} image px per CSS px. ${sizeMeasurementNote}`,
  });
};

button("delete-data").onclick = async () => {
  if (deleting || !confirm("Delete the saved figures and undo history from this device?")) return;
  changed = true;
  deleting = true;
  button("delete-data").disabled = true;
  byId("workspace").inert = true;
  const header = document.querySelector("header")!;
  header.inert = true;
  try {
    if (!(await saveOnDevice(null))) return;
    journal.reset(initial());
    side = "before";
    verdictFilter = "all";
    finishDraft(false);
    paint();
    select("examples").value = "0";
    post("Local figure and undo history cleared.");
  } finally {
    deleting = false;
    byId("workspace").inert = false;
    header.inert = false;
    button("delete-data").disabled = false;
    button("delete-data").focus();
  }
};

async function runExport(trigger: HTMLButtonElement) {
  trigger.disabled = true;
  try {
    await exportFigure(current(), select("export-format").value);
    post("Export prepared.");
  } catch (error) {
    post("Could not export. " + humanError(error));
  } finally {
    trigger.disabled = false;
  }
}

const preview = byId<HTMLDialogElement>("figure-preview");
const previewStatus = byId("preview-status");
preview.addEventListener("close", () => {
  byId("preview-image").replaceChildren();
  previewStatus.textContent = "";
  button("preview").focus();
});
button("preview").onclick = async () => {
  button("preview").disabled = true;
  previewStatus.textContent = "";
  try {
    const scene = createScene(current());
    const previewScale = Math.min(2, Math.max(1, window.devicePixelRatio || 2));
    const figure = await drawScene(scene, previewScale);
    figure.style.width = scene.width + "px";
    figure.setAttribute("role", "img");
    figure.setAttribute("aria-label", "Export layout of " + current().before.title);
    byId("preview-image").replaceChildren(figure);
    button("preview").disabled = false;
    button("preview").focus();
    preview.showModal();
  } catch (error) {
    post("Could not preview. " + humanError(error));
  } finally {
    button("preview").disabled = false;
  }
};

button("preview-copy").onclick = async () => {
  const trigger = button("preview-copy");
  trigger.disabled = true;
  try {
    const scale = await copyFigurePng(current());
    previewStatus.textContent = `${scale}× PNG copied to clipboard. Paste into Slides, Keynote, or Figma.`;
    post(`${scale}× PNG copied to clipboard.`);
  } catch (error) {
    previewStatus.textContent = humanError(error);
  } finally {
    trigger.disabled = false;
  }
};
button("preview-export").onclick = () => void runExport(button("preview-export"));
button("export").onclick = () => void runExport(button("export"));

function upgradeLegacyExample(doc: Doc): Doc {
  if (doc.image.width !== 780 || doc.image.height !== 565) return doc;
  for (let i = 0; i < comparisonExampleIndex; i++) {
    const fresh = exampleDocument(i);
    if (fresh.image.alt === doc.image.alt) return { ...doc, image: fresh.image };
  }
  const cmp = comparisonExampleWorkspace();
  if (cmp.before.image.alt === doc.image.alt) return { ...doc, image: cmp.before.image };
  if (cmp.after && cmp.after.image.alt === doc.image.alt) return { ...doc, image: cmp.after.image };
  return doc;
}

paint();
void readLocal().then(value => {
  if (!value || changed) return;
  const restored = parseWorkspace(value);
  const upgraded = workspace(
    upgradeLegacyExample(restored.before),
    restored.after ? upgradeLegacyExample(restored.after) : undefined,
  );
  journal.reset(upgraded);
  select("examples").value = "";
  paint();
  post("Restored your saved figure.");
}).catch(() => post("Local storage is unavailable. Export JSON to keep your work."))
  .finally(() => { byId("workspace").dataset.ready = "true"; });
