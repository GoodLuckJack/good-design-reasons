# Local trial and release audit (`v0.1.0`)

Local trial is ready. Release status remains **BLOCKED** pending owner review,
creating the public GitHub repository (and adding its URL to `CITATION.cff` /
`README.md`), and running a local WebKit / Firefox check outside the restricted
command sandbox.

| Check | Result |
|---|---|
| `npm run check` (strict TypeScript, offline single-file build, 9 tests incl. 2,000 seeded layout cases, repo audit) | PASS (Node v26.7.0, 0 runtime deps, SPDX/secret/local-path/history checks clean) |
| Headless Chromium 156 end-to-end trial (Round 1: GPS JPEG import, keyboard mark, Bad validation, Undo/Redo, 390 px reflow, all 5 EXIF-free exports; Round 2: `Preview figure` modal, one-click `Copy PNG` 2× clipboard copy, `Escape` focus return, light & dark mode `axe-core`, 0 severe console errors) | PASS (0 `axe-core` violations in light and dark modes; `scrollWidth` 375 <= 390 at 390 px; `Copy PNG` succeeded on `file://` in Chromium 156; all 5 formats stripped EXIF/GPS) |
| Local macOS Playwright (`chromium`, `webkit`, `firefox`) inside restricted command sandbox | NOT RUN / BLOCKED by macOS sandbox browser launch restrictions (`SEGV_ACCERR` / `sandbox_extension_issue_file_to_process`); run `npm run test:browser` locally in Terminal before tagging `v0.1.0` |
| `git fsck --full` and `git diff HEAD --check` | Verified post-commit on the `gemini` handoff branch |

Screen-reader operation and the three-minute first-user target still require
manual user testing. No user interviews or performance metrics were fabricated.
