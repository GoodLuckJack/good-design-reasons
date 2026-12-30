# Good Design Reasons: annotate good and bad design

A free, offline-first tool to annotate UI screenshots, explain why a design
works or fails, back decisions with measurable evidence, and export slide-ready
figures for portfolio case studies and design reviews.

## Try it locally

Use Node.js 22.6 or newer. Run `npm ci` and `npm run build`, then open
`dist/index.html` in a browser. The single HTML file can be moved and opened
offline with a double click. It opens on an original fictional example with
measured evidence so you can inspect a Good and a Bad mark immediately.

- **Import:** Open a PNG, JPEG, WebP or previously exported JSON figure, drop or paste an image, or pick a built-in fictional example (including `Reedloop Ferry · Before & after`).
- **Mark:** Click for a point, drag a region, click an existing numbered badge to edit it, or choose **New mark** to enter coordinates by keyboard.
- **Explain:** Pick **Good**, **Bad**, or **Depends**, link one of 24 sourced WCAG 2.2 principles (or a custom rationale), and attach approximate contrast or target-size evidence. Each **Bad** mark requires a suggested change.
- **Compare:** Use **Before & after** for a two-screen redesign comparison with independent marks and a unified side-by-side export.
- **Preview & export:** Open **Preview figure** to inspect the standalone slide layout, then export PNG at 2×, PDF, SVG, Markdown, or editable JSON.
- **Privacy:** Imported images stay on your device. Raster imports are normalized to static pixels and EXIF/GPS metadata is stripped from exports. Use **Delete local data** to clear saved figures and undo history.

Imported images must fit within 12 MiB, 8,192 pixels per side and 24 megapixels.
Screenshot contrast and target-size measurements are approximate because of
antialiasing and scaling; verify colors and hit areas in the implemented UI.

## Checks

Run `npm run check` for strict TypeScript, the offline build, core tests and
repository audits. Run `npx playwright-core install chromium firefox webkit` and
`npm run test:browser` for the browser workflows. Set `GDR_BROWSER` to
`chromium`, `firefox` or `webkit` to select one engine.

## Figure format

The [figure schema](schema/document-v1.schema.json) describes a portable
figure. The [comparison schema](schema/comparison-v1.schema.json) wraps two
figures. A document may omit embedded image bytes. Runtime validation also
checks unique mark IDs, complete image-region bounds, and base64 payload
length. Errors have a code, an RFC 6901 JSON Pointer, and a message.

## Credits

GoodLuckJack provided the product brief and direction. OpenAI Codex and Google
Gemini assisted with development. Development tools include esbuild, TypeScript,
Playwright Core, and axe-core. See [third-party notices](THIRD_PARTY_NOTICES.txt),
[provenance](docs/PROVENANCE.md), and [references](docs/REFERENCES.md) for
dependencies and source material.

## How to cite

If you reference Good Design Reasons or cite figures made with it, include the
project name, author, version, and repository link (once published), matching
[`CITATION.cff`](CITATION.cff):

```bibtex
@software{goodluckjack_good_design_reasons,
  author  = {{GoodLuckJack}},
  title   = {Good Design Reasons},
  version = {0.1.0-dev},
  license = {MIT}
}
```

If you reuse or adapt the source code directly, follow the [MIT License](LICENSE)
and preserve the copyright notice (`Copyright (c) 2026 GoodLuckJack`) and
permission notice.

Made with Good Design Reasons.
