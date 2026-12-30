# Local release audit for v0.1.0

Release candidates run the complete Playwright suite in GitHub Actions
before the standalone artifact can be deployed to Pages.

| Check | Observed result |
|---|---|
| `npm run check` | PASS, strict TypeScript, single-file build, 9 tests including 2,000 seeded layout cases, and repository audit |
| Gemini handoff and local official copy | PASS, both copies moved to the handoff tip with `git fsck --full` passing |
| `npm run test:browser` | 6 PASS on GitHub Actions across Chromium, Firefox and WebKit ([run 52712740922](https://github.com/GoodLuckJack/good-design-reasons/actions/runs/52712740922)). On this Mac, the bundled Firefox was blocked at browser launch by a process-permission error. |
| Installed Chrome 159 | PASS, both complete browser workflows at 2× DPR. The visible 848.27 × 614.44 CSS px stage used a 1697 × 1229 backing store. Real clipboard readback yielded a 2252 × 1804 PNG. |
| Playwright WebKit | PASS, both complete browser workflows, including live selection, clipboard PNG payload with active user gesture, and five file exports |
| Installed Safari | PASS for native feature checks. The exact offline page copied a PNG through Safari’s UI. An instrumented copy verified the 2× stage, PNG import, selection pixels, region creation and all five export payloads. Safari WebDriver timed out; the region test used synthetic pointer events. |
| Installed Firefox 146 | PASS for local browser smoke: visible image, adding a mark, undo, redo, comparison and producing all five export payloads. A second native run also passed 2× stage, PNG import, selection pixels, region creation and all five export payloads using an instrumented copy. These are focused native tests. |
| Assets and history | Automated tracked-file and history scans found no matches for credential patterns, machine paths, personal email patterns or the reviewed employer/internal names. Visually reviewed the three fictional example images. No PNG EXIF chunks in the refreshed assets. |

The clipboard assertion waits up to 15 seconds for PNG encoding and reports
the app’s actual feedback when copying fails. The original 5-second wait
timed out in a fresh Chromium run.

The browser suite also covers import by file, drag or paste, keyboard
annotations, Bad-mark validation, clipboard rendering, comparison, saved
workspaces, clearing local data, 390 px reflow, axe-core, hostile raster/SVG/
JSON/text handling and GPS metadata removal across exports. It verifies that
a restored image with the same description as an example retains its own
pixels. It does not test a real screen reader or time a first-time user.

The build remains one offline HTML with a hash-based CSP and no runtime
dependencies. The MIT license, SPDX headers, dependency notices, provenance
and WCAG source register remain in the repository. The citation is version
0.1.0. The repository URL is recorded in the citation.
