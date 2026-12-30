// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { test } from "node:test";
import { layouts } from "../src/core/document.ts";
import { layoutFigure } from "../src/core/layout.ts";

const seed = 0x47524432;
const epsilon = 1e-8;

function generator(initialState) {
  let state = initialState;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

function intersects(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width &&
    a.y < b.y + b.height && b.y < a.y + a.height;
}

// Clip the segment parameter t in [0, 1] against each axis of the box.
function hitsBox(start, end, box) {
  let enter = 0;
  let exit = 1;
  for (const [axis, length] of [["x", box.width], ["y", box.height]]) {
    const min = box[axis] - epsilon;
    const max = box[axis] + length + epsilon;
    const delta = end[axis] - start[axis];
    if (delta === 0) {
      if (start[axis] < min || start[axis] > max) return false;
      continue;
    }
    const intersections = [(min - start[axis]) / delta, (max - start[axis]) / delta];
    enter = Math.max(enter, Math.min(...intersections));
    exit = Math.min(exit, Math.max(...intersections));
    if (enter > exit) return false;
  }
  return true;
}

function contains(box, point) {
  return point.x >= box.x - epsilon && point.x <= box.x + box.width + epsilon &&
    point.y >= box.y - epsilon && point.y <= box.y + box.height + epsilon;
}

test("layout properties across 2,000 seeded random cases with 1–16 marks", t => {
  const random = generator(seed);
  const counts = Array(16).fill(0);
  let runs = 0;
  for (let trial = 0; trial < 2000; trial++) {
    const count = trial % 16 + 1;
    counts[count - 1]++;
    const image = { width: 1 + random() * 4096, height: 1 + random() * 4096 };
    const width = 90 + random() * 420;
    if (trial % 23 === 0) image.width = 1;
    if (trial % 31 === 0) image.height = 1;
    const marks = Array.from({ length: count }, (_, index) => {
      const x = random();
      const y = random();
      const region = { x, y, w: random() * (1 - x), h: random() * (1 - y) };
      switch (trial % 13) {
        case 0:
          Object.assign(region, { x: 0.5, y: 0.5, w: 0, h: 0 });
          break;
        case 1:
          Object.assign(region, { x: index % 2, y: (index >> 1) % 2, w: 0, h: 0 });
          break;
        case 2:
          Object.assign(region, { x: 0, y: 0, w: 1, h: 1 });
          break;
      }
      return { id: "mark-" + index, region, cardHeight: 32 + random() * 740 };
    });

    for (const mode of layouts) {
      const context = `seed ${seed}, case ${trial + 1}, ${count} marks, ${mode}`;
      const output = layoutFigure(image, marks, mode, width);
      runs++;
      assert.deepEqual(layoutFigure(image, marks, mode, width), output, context);
      const bounds = { x: 0, y: 0, width: output.width, height: output.height };
      assert.ok(Number.isFinite(bounds.width) && Number.isFinite(bounds.height), context);
      assert.equal(output.image.width, image.width, context);
      assert.equal(output.image.height, image.height, context);
      assert.equal(output.marks.length, count, context);
      for (const box of [output.image, ...output.marks.map(mark => mark.card)]) {
        assert.ok(contains(bounds, box), context);
        assert.ok(contains(bounds, { x: box.x + box.width, y: box.y + box.height }), context);
      }
      for (const [index, mark] of output.marks.entries()) {
        assert.equal(mark.id, marks[index].id, context);
        assert.equal(mark.number, index + 1, context);
        assert.equal(mark.card.height, marks[index].cardHeight, context);
        assert.equal(mark.card.width, width, context);
        assert.ok(contains(output.image, mark.region), context);
        assert.ok(contains(output.image, {
          x: mark.region.x + mark.region.width,
          y: mark.region.y + mark.region.height,
        }), context);
        assert.ok(contains(mark.region, mark.anchor), context);
        assert.ok(!intersects(mark.card, output.image), context);
        for (const other of output.marks.slice(index + 1)) {
          assert.ok(!intersects(mark.card, other.card), context);
        }
        if (mode === "cards") {
          assert.equal(mark.leader.length, 0, context);
          assert.ok(mark.card.y > output.image.y + output.image.height, context);
        } else {
          assert.equal(mark.leader.length, 3, context);
          assert.deepEqual(mark.leader[0], mark.anchor, context);
          assert.ok(contains(mark.card, mark.leader.at(-1)), context);
          assert.ok(contains(bounds, mark.leader[1]), context);
          const left = mode === "around" && marks[index].region.x + marks[index].region.w / 2 < 0.5;
          assert.ok(left ? mark.card.x + mark.card.width < output.image.x :
            mark.card.x > output.image.x + output.image.width, context);
          for (const other of output.marks) {
            if (other.id === mark.id) continue;
            for (let segment = 1; segment < mark.leader.length; segment++) {
              assert.ok(!hitsBox(mark.leader[segment - 1], mark.leader[segment], other.card), context);
            }
          }
        }
      }
    }
  }
  assert.deepEqual(counts, Array(16).fill(125));
  assert.equal(runs, 6000);
  t.diagnostic(`seed ${seed} (0x${seed.toString(16)}), 125 cases per mark count, ${runs} layout evaluations`);
});

test("empty layouts preserve the image and invalid layout inputs are rejected", () => {
  for (const mode of layouts) {
    const output = layoutFigure({ width: 20, height: 30 }, [], mode);
    assert.deepEqual(output, {
      width: 52, height: 62, image: { x: 16, y: 16, width: 20, height: 30 }, marks: [],
    });
  }
  assert.throws(() => layoutFigure({ width: Infinity, height: 30 }, [], "side"), RangeError);
  const mark = { id: "m", region: { x: 0, y: 0, w: 1, h: 1 }, cardHeight: 24 };
  assert.throws(() => layoutFigure({ width: 20, height: 30 }, [mark, mark], "around"), RangeError);
  assert.throws(() => layoutFigure({ width: 20, height: 30 }, [{ ...mark, cardHeight: 0 }], "cards"),
    RangeError);
});
