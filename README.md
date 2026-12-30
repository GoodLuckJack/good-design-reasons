# Good Design Reasons: annotate good and bad design

A free tool to annotate UI screenshots and explain why a design is good or bad.

Good Design Reasons is being built for design critique, UX review, and UI
annotation. The planned workflow links good and bad design examples to
design principles and produces a figure for a portfolio case study,
classroom handout, or review deck.

## Try it locally

Use Node.js 22.6 or newer. Run `npm ci` and `npm run build`, then open
`dist/index.html` in a browser. The single HTML file can be moved and opened
offline. It starts with an annotated fictional example.

- Open a PNG, JPEG, WebP or a previously exported JSON figure. Drop or paste an image as an alternative to the file picker.
- Click or drag on the image, or choose **New mark** and enter region coordinates by keyboard. Each Bad mark requires a suggested change.
- Use **Before & after** for a second figure with its own annotations. Choose the side you want to edit before opening an image.
- Pick two screenshot colors for approximate contrast or enter them as hex values. Set pixels per CSS pixel to use a region as size evidence.
- Open **How to use** for the basic workflow, filter the critique by verdict, or use **Preview figure** to review the visual export layout.
- Export PNG at 2×, PDF, SVG, Markdown or editable JSON. Markdown contains the written critique. PDF uses a raster page. SVG keeps the callouts as text and paths.
- Use **Delete local data** to clear saved figures and undo history. Local saving depends on browser storage settings. Export JSON before moving the HTML or clearing browser data.

Imported images must fit within 12 MiB, 8,192 pixels per side and 24 megapixels.
The editor normalizes raster imports to static, metadata-free pixels and may
downscale large images. It uses the original figure aspect ratio in exports.
For very large figures, use SVG when the raster export reaches browser limits.

## Checks

Run `npm run check` for strict TypeScript, the offline build, core tests and
repository audits. Run `npx playwright-core install chromium firefox webkit` and
`npm run test:browser` for the browser workflows. Set `GDR_BROWSER` to
`chromium`, `firefox` or `webkit` to select one engine.

## Figure format

The [figure schema](schema/document-v1.schema.json) describes a portable
figure. The [comparison schema](schema/comparison-v1.schema.json) wraps two figures. A document may omit embedded image bytes. Runtime validation
also checks unique mark IDs, complete image-region bounds, and base64 payload
length. Errors have a code, an RFC 6901 JSON Pointer, and a message.

The core accepts PNG, JPEG and WebP data URLs up to 16 MiB of encoded text and
pixel dimensions from 1 to 16,384 per axis. These are format checks. The import
pipeline will verify decoded type, dimensions and resource use.

## Credits

GoodLuckJack provided the product brief. OpenAI Codex assisted with development.
Development tools include esbuild, TypeScript, Playwright Core and axe-core.
See [third-party notices](THIRD_PARTY_NOTICES.txt) and
[references](docs/REFERENCES.md) for dependencies and source material.

## Cite this project

```bibtex
@software{goodluckjack_good_design_reasons,
  author = {{GoodLuckJack}},
  title = {Good Design Reasons},
  version = {0.1.0-dev}
}
```

Made with Good Design Reasons.
