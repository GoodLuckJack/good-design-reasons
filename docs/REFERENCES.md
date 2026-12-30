# References

## M0 validation

- World Wide Web Consortium (2024). [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/2024/REC-WCAG22-20241212/). The mockups reference 1.4.3 Contrast (Minimum), 2.5.8 Target Size (Minimum), and 3.3.2 Labels or Instructions. These criteria concern individual aspects of a design and require verification on the implemented interface.

## Foundation

- [esbuild JavaScript API](https://esbuild.github.io/api/)
- [Node.js test runner](https://nodejs.org/api/test.html)

## Core

World Wide Web Consortium (2024). [Web Content Accessibility Guidelines
(WCAG) 2.2](https://www.w3.org/TR/2024/REC-WCAG22-20241212/).
The [principle catalog](../src/core/principles.ts) names and links the individual
success criterion behind each of its 24 entries and describes its limits.
The entries use guidance from levels A, AA and AAA.

The contrast implementation follows the Recommendation's [contrast ratio
definition](https://www.w3.org/TR/2024/REC-WCAG22-20241212/#dfn-contrast-ratio)
and [sRGB relative luminance
definition](https://www.w3.org/TR/2024/REC-WCAG22-20241212/#dfn-relative-luminance).
Thresholds come from 1.4.3 and 1.4.11.
