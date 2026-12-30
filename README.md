# Good Design Reasons

**Show the judgment behind the design.**

AI can generate an interface in seconds. Design taste and professional judgment
show up in the details you notice, the evidence and principles behind your
assessment, and the change you recommend. Good Design Reasons helps you make
that reasoning visible in a portfolio or design review.

Mark what works, explain what gets in the way, and show how you would improve
it. Export the evidence and annotations as a slide-ready figure. The tool runs
offline and deliberately leaves scoring and design decisions to people. Every
screenshot stays on your device.

---

## What you can export

### 1. Portfolio & design-review slide figure
Annotate a screen with numbered **Good**, **Bad**, or **Depends** callouts, attach sourced WCAG 2.2 principles and approximate measurements, and export a 2× PNG (or copy it straight to your clipboard from **Preview figure**) ready to drop into Slides, Keynote, or Figma.

![Portfolio slide export example showing Mosskiln Studio signup annotations with measured evidence](docs/images/portfolio-slide-example.png)

### 2. Unified Before & after comparison
Show a redesign side by side in one balanced figure, with independent numbered callouts on each screen and a single reference footer.

![Before and after comparison export example showing Reedloop Ferry ticket flow improvements](docs/images/before-after-example.png)

### 3. Clean, screenshot-first editor
A four-step strip (**Import → Mark → Explain → Preview & export**) guides first-time users from opening a screenshot to exporting a figure in minutes.

![Good Design Reasons desktop workspace with four-step guide, canvas annotations, and critique panel](docs/images/editor-workspace.png)

---

## Try it in 30 seconds

[Try online](https://goodluckjack.github.io/good-design-reasons/) · [Download the offline HTML](https://github.com/GoodLuckJack/good-design-reasons/releases/latest)

If you have a built `dist/index.html` (from a release download or after running `npm run build`), **double-click `dist/index.html`** in any modern browser. It runs completely offline with zero runtime dependencies and opens on an original fictional example (`Mosskiln Studio`) so you can inspect a **Good** and a **Bad** mark right away.

1. **Import:** Open a PNG, JPEG, WebP, or previously exported JSON figure, drag-and-drop or paste an image from your clipboard, or switch to a built-in fictional example (including `Reedloop Ferry · Before & after`).
2. **Mark:** Click on the screenshot for a point, drag a rectangle for a region, click any numbered badge to edit it, or choose **New mark** to enter coordinates by keyboard.
3. **Explain:** Label each mark **Good**, **Bad**, or **Depends**, link one of 24 sourced WCAG 2.2 principles (or write a custom rationale), and attach approximate contrast or target-size evidence. Every **Bad** mark requires a concrete suggested change.
4. **Preview & export:** Open **Preview figure** to verify the standalone slide layout, click **Copy PNG** to paste straight into your deck, or export **PNG 2×**, **PDF**, **SVG**, **Markdown**, or editable **JSON**.

### Privacy & measurement limits
- **Local-only:** Imported images never leave your browser. Raster imports are normalized to static pixels, and EXIF/GPS metadata is stripped from exports. Use **Delete local data** anytime to clear saved figures and undo history.
- **Import limits:** Images must fit within 12 MiB, 8,192 pixels per side, and 24 megapixels.
- **Approximate measurements:** Contrast and target-size values are sampled from screenshot pixels and may shift due to antialiasing or scaling. Always verify exact colors and hit areas in the implemented UI.

---

## Build from source

Requires **Node.js 22.6 or newer**.

```bash
npm ci
npm run build
```

Then open `dist/index.html` in your browser.

### Verification & tests

```bash
# Strict TypeScript, single-file offline build, unit/layout tests, and repo audit
npm run check

# Browser end-to-end checks (Chromium, Firefox, WebKit)
npx playwright-core install chromium firefox webkit
npm run test:browser
```

Set `GDR_BROWSER` to `chromium`, `firefox`, or `webkit` to run a single browser engine.

---

## Portable figure format

The [figure schema](schema/document-v1.schema.json) defines a portable single-screen critique, and the [comparison schema](schema/comparison-v1.schema.json) wraps two figures for Before & after mode. Documents may omit embedded image bytes. Runtime validation checks unique mark IDs, complete image-region bounds, and base64 payload length, returning structured errors with a code, an RFC 6901 JSON Pointer, and a message.

## Credits & notices

GoodLuckJack provided the product brief and direction. OpenAI Codex and Google Gemini assisted with development. Build and test tools include `esbuild`, `typescript`, `playwright-core`, and `axe-core` (all dev-only; zero runtime dependencies). See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt), [docs/PROVENANCE.md](docs/PROVENANCE.md), and [docs/REFERENCES.md](docs/REFERENCES.md) for full dependency notices and principle citations.

## How to cite

If you reference Good Design Reasons or cite figures made with it, include the project name, author, version, and repository link (once published), matching [`CITATION.cff`](CITATION.cff):

```bibtex
@software{goodluckjack_good_design_reasons,
  author  = {{GoodLuckJack}},
  title   = {Good Design Reasons},
  version = {0.1.0},
  license = {MIT}
}
```

If you reuse or adapt the source code, follow the [MIT License](LICENSE) and preserve the copyright notice (`Copyright (c) 2026 GoodLuckJack`) and permission notice.

Made with Good Design Reasons.
