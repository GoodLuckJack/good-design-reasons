// SPDX-License-Identifier: MIT

const recommendation = "https://www.w3.org/TR/2024/REC-WCAG22-20241212/";

function principle<const Id extends string>(
  id: Id, name: string, explanation: string, limit: string,
  criterion: string, anchor: string,
) {
  return {
    id, name, explanation, limit,
    source: {
      author: "World Wide Web Consortium",
      year: 2024,
      title: "Web Content Accessibility Guidelines (WCAG) 2.2",
      criterion,
      url: recommendation + "#" + anchor,
    },
  } as const;
}

export const principles = [
  principle("grouping", "Grouping",
    "When a layout groups related items, carry that relationship into the text or structure so readers can tell what belongs together in other presentations.",
    "The criterion addresses preserving meaning. It leaves the spacing and visual treatment of a group to the designer.",
    "1.3.1 Info and Relationships", "info-and-relationships"),
  principle("alignment", "Text alignment",
    "Let readers use a ragged margin for prose. Forcing both edges to line up can stretch spaces and make it harder to track words.",
    "This AAA guidance concerns adjustable blocks of text. Tables, short labels and different writing systems have different alignment needs.",
    "1.4.8 Visual Presentation", "visual-presentation"),
  principle("contrast", "Text contrast",
    "Separate text from its background so people who have trouble perceiving small differences in brightness can read it more easily.",
    "The minimum varies with text size and weight, and the criterion exempts certain text such as logotypes. Screenshot samples are approximate.",
    "1.4.3 Contrast (Minimum)", "contrast-minimum"),
  principle("hierarchy", "Heading hierarchy",
    "Give sections headings so readers can scan a long piece of writing and decide where to start.",
    "The cited AAA criterion applies to sections of writing. It gives no fixed type scale for headings or controls.",
    "2.4.10 Section Headings", "section-headings"),
  principle("target-size", "Target size",
    "Give taps and clicks enough room so people with limited pointer precision can select the intended control.",
    "The 24 × 24 CSS px minimum has exceptions, including spacing for some smaller targets. Check the actual hit area.",
    "2.5.8 Target Size (Minimum)", "target-size-minimum"),
  principle("feedback", "Status feedback",
    "When an action produces a result or progress update, make the status available to assistive technology while the person stays where they were working.",
    "The criterion covers status messages that do not move focus. A dialog that requires an immediate decision needs a different interaction.",
    "4.1.3 Status Messages", "status-messages"),
  principle("consistency", "Consistent identification",
    "Identify controls that do the same job consistently across related pages so people can reuse what they learned on an earlier screen.",
    "Labels can adapt to their objects, such as printing a receipt or printing a schedule. Actions with different effects need distinct identification.",
    "3.2.4 Consistent Identification", "consistent-identification"),
  principle("recognition", "Recognizable link purpose",
    "Use descriptive link text or a clear nearby context so readers can tell where a link leads before following it.",
    "The criterion permits programmatically available context and recognizes cases where the purpose is inherently ambiguous.",
    "2.4.4 Link Purpose (In Context)", "link-purpose-in-context"),
  principle("error-prevention", "Error prevention",
    "For a consequential submission, give people a way to undo it, correct detected mistakes or review their choices before finalizing.",
    "The AA criterion covers specified high-impact actions. Routine changes may need less friction.",
    "3.3.4 Error Prevention (Legal, Financial, Data)", "error-prevention-legal-financial-data"),
  principle("reading-order", "Reading order",
    "When order affects meaning, keep a comprehensible sequence available outside the visual layout so instructions still make sense when read aloud.",
    "More than one sequence can make sense for independent items. Reading order and keyboard focus order need separate checks.",
    "1.3.2 Meaningful Sequence", "meaningful-sequence"),
  principle("color-cues", "Cues beyond color",
    "Pair colors that carry meaning with a label, shape or another visible cue so people can distinguish states without relying on hue.",
    "The secondary cue must communicate the same distinction. Test text and graphics for contrast separately.",
    "1.4.1 Use of Color", "use-of-color"),
  principle("non-text-contrast", "Non-text contrast",
    "Give meaningful control states and parts of graphics enough contrast against adjoining colors to make them distinguishable.",
    "The 3:1 requirement concerns visual information needed to identify the control, state or graphic. Decorative details and some controls are exempt.",
    "1.4.11 Non-text Contrast", "non-text-contrast"),
  principle("input-labels", "Input labels and instructions",
    "Name what belongs in each field and explain unfamiliar formats before entry so people can provide the information you need.",
    "Extra instructions are most useful where the label leaves a real question. Also verify the label association in the implemented form.",
    "3.3.2 Labels or Instructions", "labels-or-instructions"),
  principle("error-identification", "Error identification",
    "When the interface detects a mistake, name the affected input and describe the problem in words so the person knows where to look.",
    "The criterion concerns detected errors. A message can identify a problem without giving enough information to repair it.",
    "3.3.1 Error Identification", "error-identification"),
  principle("error-recovery", "Error recovery",
    "When a correction is known, suggest a concrete next step so people can retry without guessing the expected input.",
    "A suggestion can be withheld when exposing it would undermine security or the purpose of the interaction.",
    "3.3.3 Error Suggestion", "error-suggestion"),
  principle("redundant-entry", "Avoid repeated entry",
    "When a process needs the same detail again, offer the earlier value so people can avoid retyping or remembering it.",
    "The criterion applies within the same process. Resupply can be essential, needed for security or appropriate when prior data is no longer valid.",
    "3.3.7 Redundant Entry", "redundant-entry"),
  principle("visible-focus", "Visible keyboard focus",
    "Keep a visible indicator on the keyboard-focused control so people know what their next keystroke will act on.",
    "This criterion addresses visibility. Check focus order and whether overlays hide the focused control as separate issues.",
    "2.4.7 Focus Visible", "focus-visible"),
  principle("focus-order", "Focus order",
    "When tab order affects a task, move focus through controls in a sequence that makes sense for completing it.",
    "Several orders can preserve meaning. Judge the actual keyboard path in the implemented view.",
    "2.4.3 Focus Order", "focus-order"),
  principle("keyboard", "Keyboard operation",
    "Make actions available from the keyboard so people can finish a task without precision pointing or timed keystrokes.",
    "The exception concerns functions whose result inherently depends on the motion path, such as drawing a freehand line.",
    "2.1.1 Keyboard", "keyboard"),
  principle("drag-alternative", "Alternatives to dragging",
    "Provide another single-pointer path for drag actions, such as move buttons for rearranging a list, so people can act without holding and moving the pointer together.",
    "Essential dragging and unmodified browser behavior have exceptions. Keyboard operation is a separate requirement.",
    "2.5.7 Dragging Movements", "dragging-movements"),
  principle("reflow", "Reflow",
    "Let content reorganize as the view narrows so people can read and use it without repeatedly panning across each line.",
    "Maps, wide tables and other content that needs a two-dimensional layout can qualify for an exception.",
    "1.4.10 Reflow", "reflow"),
  principle("text-spacing", "Adjustable text spacing",
    "Leave room for people to increase word, letter, line and paragraph spacing without clipping text or losing controls.",
    "The criterion tests resilience to spacing changes in supported markup and writing systems. It leaves default spacing to the designer.",
    "1.4.12 Text Spacing", "text-spacing"),
  principle("resize-text", "Resizable text",
    "Keep content and controls usable when people enlarge text to 200 percent so readers can choose a comfortable size.",
    "The criterion excludes captions and images of text. Check reflow separately.",
    "1.4.4 Resize Text", "resize-text"),
  principle("pointer-cancellation", "Pointer cancellation",
    "Let people back out of a mistaken press before it takes effect, for example by letting them move off a button before releasing it.",
    "The criterion offers multiple ways to handle cancellation and recognizes cases in which activation on press is essential.",
    "2.5.2 Pointer Cancellation", "pointer-cancellation"),
] as const;

export type Principle = typeof principles[number];
export type PrincipleId = Principle["id"] | "custom";

const ids = new Set<string>(principles.map(entry => entry.id));

export function isPrincipleId(value: unknown): value is PrincipleId {
  return typeof value === "string" && (value === "custom" || ids.has(value));
}

export function searchPrinciples(query: string): readonly Principle[] {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return principles.filter(entry => {
    const text = [
      entry.id, entry.name, entry.explanation, entry.limit, entry.source.criterion,
    ].join(" ").toLowerCase();
    return tokens.every(token => text.includes(token));
  });
}
