// SPDX-License-Identifier: MIT

import type { Rect } from "../core/layout.ts";

/** Prefer a badge near its region, with room for neighbouring numbers. */
export function badgePlacer(image: Rect) {
  const placed: Rect[] = [];
  return (region: Rect, width: number, height: number): Rect => {
    const smallTarget = region.width > 0 && region.height > 0 &&
      region.width <= width * 1.15 && region.height <= height * 1.15;
    const initialX = smallTarget ? region.x + region.width / 2 - width / 2 : region.x + region.width - width;
    const initialY = smallTarget ? region.y - height - 4 : region.y - height / 2;
    const at = (x: number, y: number): Rect => ({
      x: Math.max(image.x, Math.min(image.x + image.width - width, x)),
      y: Math.max(image.y, Math.min(image.y + image.height - height, y)),
      width, height,
    });
    const fits = (box: Rect) => placed.every(prior =>
      box.x + width + 2 <= prior.x || prior.x + prior.width + 2 <= box.x ||
      box.y + height + 2 <= prior.y || prior.y + prior.height + 2 <= box.y);
    const fallback = at(initialX, initialY);
    let box = fallback;
    for (let ring = 1; ring <= 8 && !fits(box); ring++) {
      const dx = ring * (width + 3);
      const dy = ring * (height + 3);
      const choices = [[0, -dy], [0, dy], [-dx, 0], [dx, 0],
        [-dx, -dy], [dx, -dy], [-dx, dy], [dx, dy]];
      box = choices.map(([x, y]) => at(initialX + x, initialY + y)).find(fits) ?? fallback;
    }
    placed.push(box);
    return box;
  };
}
