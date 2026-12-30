// SPDX-License-Identifier: MIT

import type { Layout, Region } from "./document.ts";
import { regionFits } from "./validation.ts";

export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };
export type Size = Pick<Rect, "width" | "height">;

export type LayoutMark = { id: string; region: Region; cardHeight: number };
export type PositionedMark = {
  id: string;
  number: number;
  region: Rect;
  anchor: Point;
  card: Rect;
  leader: readonly Point[];
};
export type FigureLayout = {
  width: number;
  height: number;
  image: Rect;
  marks: PositionedMark[];
};

const margin = 16;
const gutter = 32;
const gap = 12;

function dimension(value: number): boolean {
  return Number.isFinite(value) && value >= 1 && value <= 1_000_000;
}

/**
 * Coordinates use a top-left origin. Pass the displayed image size and
 * the measured height of each explanation at the chosen card width.
 */
export function layoutFigure(
  imageSize: Size, marks: readonly LayoutMark[], mode: Layout, cardWidth = 280,
): FigureLayout {
  if (![imageSize.width, imageSize.height, cardWidth].every(dimension)) {
    throw new RangeError("Image dimensions and card width must be between 1 and 1,000,000.");
  }
  const ids = new Set<string>();
  for (const mark of marks) {
    if (!regionFits(mark.region) || !dimension(mark.cardHeight) || ids.has(mark.id)) {
      throw new RangeError("Each mark needs an in-bounds region, a valid card height and a unique ID.");
    }
    ids.add(mark.id);
  }

  const hasLeft = mode === "around" && marks.some(mark => mark.region.x + mark.region.w / 2 < 0.5);
  const image = {
    x: margin + (hasLeft ? cardWidth + gutter : 0),
    y: margin,
    width: imageSize.width,
    height: imageSize.height,
  };
  const imageRight = image.x + image.width;
  const imageBottom = image.y + image.height;

  const entries = marks.map((mark, index) => {
    const { x, y, w, h } = mark.region;
    const region = {
      x: image.x + x * image.width,
      y: image.y + y * image.height,
      width: w * image.width,
      height: h * image.height,
    };
    const anchor = { x: region.x + region.width / 2, y: region.y + region.height / 2 };
    return { id: mark.id, number: index + 1, region, anchor, cardHeight: mark.cardHeight };
  });
  let positioned: PositionedMark[];
  if (mode === "cards") {
    const columns = Math.min(
      Math.max(1, Math.floor((image.width + gap) / (cardWidth + gap))),
      Math.max(1, entries.length),
    );
    let y = imageBottom + gutter;
    positioned = [];
    for (let index = 0; index < entries.length; index += columns) {
      const row = entries.slice(index, index + columns);
      row.forEach(({ cardHeight, ...entry }, column) => {
        const card = { x: image.x + column * (cardWidth + gap), y, width: cardWidth, height: cardHeight };
        positioned.push({ ...entry, card, leader: [] });
      });
      y += gap + Math.max(...row.map(entry => entry.cardHeight));
    }
  } else {
    const left: typeof entries = [];
    const right: typeof entries = [];
    entries.forEach((entry, index) => {
      const { x, w } = marks[index].region;
      (hasLeft && x + w / 2 < 0.5 ? left : right).push(entry);
    });

    function placeColumn(column: typeof entries, isLeft: boolean): PositionedMark[] {
      const edge = isLeft ? image.x : imageRight;
      const cardEdge = edge + (isLeft ? -gutter : gutter);
      let nextY = margin;
      return column.sort((a, b) => a.anchor.y - b.anchor.y || a.number - b.number)
        .map(({ cardHeight, ...entry }) => {
          const y = Math.max(nextY, entry.anchor.y - cardHeight / 2);
          const card = { x: isLeft ? cardEdge - cardWidth : cardEdge, y, width: cardWidth, height: cardHeight };
          nextY = y + cardHeight + gap;
          const leader = [
            entry.anchor,
            { x: edge, y: entry.anchor.y },
            { x: cardEdge, y: y + cardHeight / 2 },
          ];
          return { ...entry, card, leader };
        });
    }

    positioned = [...placeColumn(left, true), ...placeColumn(right, false)]
      .sort((a, b) => a.number - b.number);
  }

  let right = imageRight;
  let bottom = imageBottom;
  for (const { card } of positioned) {
    right = Math.max(right, card.x + card.width);
    bottom = Math.max(bottom, card.y + card.height);
  }
  return { width: right + margin, height: bottom + margin, image, marks: positioned };
}
