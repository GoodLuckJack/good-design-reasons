# Local trial and release audit

Local trial is ready. Release status remains **BLOCKED** pending owner review
and a local WebKit / Firefox rerun outside the restricted command sandbox.

| Check | Result |
|---|---|
| `npm run check` (strict TypeScript, offline single-file build, 9 tests incl. 2,000 seeded layout cases, repo audit) | PASS (Node v26.7.0, 46 files scanned, 0 runtime deps, SPDX/secret/local-path/history checks clean) |
| Headless Chromium 156 end-to-end trial (import GPS JPEG, keyboard mark, Bad validation, Undo/Redo, preview + Escape focus, 390 px reflow, light & dark mode, axe-core, all 5 EXIF-free exports) | PASS (0 axe-core violations in light and dark modes; `scrollWidth` 375 <= 390 at 390 px; all 5 formats stripped EXIF/GPS) |
| Local macOS Playwright (`chromium`, `webkit`, `firefox`) inside restricted command sandbox | NOT RUN / BLOCKED by macOS sandbox browser launch restrictions (`SEGV_ACCERR` / `sandbox_extension_issue_file_to_process`); prior pre-update record had Chromium & WebKit PASS and Firefox Playwright launch blocked |
| `git fsck --full` and `git diff HEAD --check` | Pending post-commit verification |

Screen-reader operation and the three-minute first-user target still require
manual user testing. No user interviews or performance metrics were fabricated.
