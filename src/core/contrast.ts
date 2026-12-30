// SPDX-License-Identifier: MIT

export type RGB = readonly [red: number, green: number, blue: number];
export type ContrastUse = "normal-text" | "large-text" | "non-text";

export const screenshotContrastNote = "Antialiasing makes screenshot color samples approximate.";

export function relativeLuminance(rgb: RGB): number {
  if (rgb.length !== 3 || Array.from(rgb).some(channel => !Number.isFinite(channel) || channel < 0 || channel > 255)) {
    throw new RangeError("Use three sRGB channels from 0 to 255.");
  }
  const [r, g, b] = rgb.map(channel => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(first: RGB, second: RGB): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function compareContrast(first: RGB, second: RGB, use: ContrastUse) {
  const ratio = contrastRatio(first, second);
  const minimum = use === "normal-text" ? 4.5 : 3;
  const criterion = use === "non-text" ? "1.4.11" : "1.4.3";
  return { ratio, minimum, meetsMinimum: ratio >= minimum, criterion, note: screenshotContrastNote };
}
