# Onboarding flow and slide-ready exports

Date: 2026-12-29

## Context

First-time users needed a clearer visual progression from opening a screenshot
to exporting a standalone critique, and exported single-figure and before/after
images needed stronger hierarchy so readers outside the app can scan numbered
observations, user impact, and next steps immediately.

## Decisions

1. **Visible four-step workflow strip and direct badge editing.** Keep the
   screenshot as the main canvas while adding a compact four-step workflow
   ribbon (`Import → Mark → Explain → Preview & export`). Allow clicking an
   existing numbered badge on the canvas to open and highlight that mark instead
   of creating an unintended point mark.
2. **Evidence-backed fictional examples, including Before & after.** Enrich the
   default fictional example (`Mosskiln Studio`) with measured size and contrast
   evidence, and add a built-in `Reedloop Ferry · Before & after` fictional
   redesign comparison so users can inspect both export paths immediately.
   Include an explicit screenshot-measurement caveat on target-size evidence
   matching the existing contrast caveat.
3. **Slide-ready single-figure and unified comparison exports.** Anchor leader
   lines to the region edge facing the card (rather than crossing through UI
   text), standardize zero-padded `01`/`02` badges across canvas and cards, add
   structured `WHAT`/`WHY`/`TRY`/`EVIDENCE` typography with WCAG 2.2 criterion
   citations in the footer, and unify Before & after exports into a single
   balanced frame with `BEFORE`/`AFTER` pills and one shared footer.
4. **Fix primary button hover contrast.** Restrict the soft hover background in
   `src/ui/main.css` to non-primary, unpressed buttons so dark-mode primary
   buttons keep accessible contrast while hovered.
