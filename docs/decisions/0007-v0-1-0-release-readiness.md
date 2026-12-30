# v0.1.0 release readiness and designer ergonomics

Date: 2026-12-29

## Context

Designers reviewing or presenting work in Slides, Keynote, or Figma most often
want to paste an annotated figure directly rather than save a file and drag it
in. Likewise, first-time visitors on GitHub evaluate a design tool in the first
few seconds from visual examples and a zero-setup way to try it.

## Decisions

1. **One-click Copy PNG in Preview.** Add a `Copy PNG` action inside the Figure
   preview dialog that writes the 2× PNG directly to the system clipboard via
   `ClipboardItem`, with a clear fallback message if a browser restricts
   clipboard image writes on `file://` origins.
2. **Visual-first README with designer quick-start.** Lead `README.md` with
   the value proposition, zero-setup ways to open the single offline HTML, and
   three fictional visual examples stored in `docs/images/` (single-figure
   slide, before/after comparison, and offline workspace). Keep Node.js build
   steps in a secondary developer section.
3. **Align `0.1.0` version and citation metadata.** Update `package.json`,
   `package-lock.json`, `CITATION.cff`, `CHANGELOG.md`, and `README.md` BibTeX
   to `0.1.0`. Add the public repository URL to `CITATION.cff` and `README.md`
   immediately after the GitHub repository is created.
