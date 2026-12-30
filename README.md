# Good Design Reasons: annotate good and bad design

A free tool to annotate UI screenshots and explain why a design is good or bad.

Good Design Reasons is being built for design critique, UX review, and UI
annotation. The planned workflow links good and bad design examples to
design principles and produces a figure for a portfolio case study,
classroom handout, or review deck.

The foundation builds a local informational page. Import, annotation and
export are planned for later milestones. Use Node.js 22.6 or newer and run
`npm ci` followed by `npm run build`. Open `dist/index.html` in a browser.

## Figure format

The [version 1 JSON Schema](schema/document-v1.schema.json) describes a
portable figure. A document may omit embedded image bytes. Runtime validation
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
