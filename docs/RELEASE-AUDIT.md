# Local trial and release audit

Local trial is ready. Release status is **BLOCKED** pending the complete
Firefox Playwright run and owner review.

| Check | Result |
|---|---|
| Fresh local clone, `npm ci --offline --ignore-scripts --no-audit --no-fund` | PASS from cache using the pinned lockfile |
| `npm run check` | PASS, 9 tests, including 2,000 seeded layout cases across all three modes |
| `GDR_BROWSER=chromium npm run test:browser` | PASS, 2 browser workflows |
| `GDR_BROWSER=webkit npm run test:browser` | PASS, 2 browser workflows |
| `GDR_BROWSER=firefox npm run test:browser` | BLOCKED, the bundled browser timed out at launch with a process permission error |
| Installed Firefox 146, local WebDriver session | PASS for rendering, adding a Bad mark, undo and redo, comparison, and producing all five export formats |
| `git fsck --full` and `git diff HEAD --check` | PASS |
| Sources and history | All 24 WCAG anchors matched official criterion headings. Secret and local-path patterns checked across all tracked blobs in the implementation history. |

The Chromium and WebKit workflows exercise the keyboard entry point, axe-core,
390 px reflow, import and comparison, autosave, clearing local data, hostile
raster/SVG/JSON/text inputs, and all five export formats. The GPS test injects
a GPS IFD into a JPEG and checks the raster bytes, including images embedded
in JSON and SVG. The PDF output also opened in an independent PDF renderer.

Screen-reader operation and the three-minute first-user target still need
manual verification. The owner reported that at least three of the five
designers shown the M0 packet identified a use for an export.
