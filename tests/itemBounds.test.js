import test from "node:test";
import assert from "node:assert/strict";
import paper from "paper/dist/paper-core.js";
import { Path } from "../src/render/canvas/shapes.js";
import { itemBounds, rememberCircleBounds, rememberLineBounds } from "../src/render/scene/itemBounds.js";

// The painter skips items whose bounds miss the repainted area, so recorded bounds must contain
// what paper.js, which drew the scene before, computes (they may be larger, never smaller).
const scope = new paper.PaperScope();
scope.setup(new scope.Size(200, 200));

const contains = (outer, inner) => outer.left <= inner.left + 1e-9 && outer.top <= inner.top + 1e-9
  && outer.right >= inner.right - 1e-9 && outer.bottom >= inner.bottom - 1e-9;

test("recorded line bounds contain paper's stroke bounds", () => {
  const cases = [
    [[1, 2], [30, 40], 3, "round"],
    [[10, 10], [10, 80], 1, "round"],
    [[50, 5], [5, 5], 0.1, "butt"],
    [[0, 0], [0, 0], 2, "round"],
    [[-20, 15], [40, -3], 6, "butt", [4, 2]]
  ];
  for (const [from, to, width, cap, dash] of cases) {
    const line = new scope.Path({ segments: [from, to], insert: false });
    line.strokeColor = "#000000";
    line.strokeWidth = width;
    line.strokeCap = cap;
    if (dash) line.dashArray = dash;
    rememberLineBounds(line, from, to, width);
    const b = line.strokeBounds;
    assert.ok(contains(itemBounds(line), { left: b.left, top: b.top, right: b.right, bottom: b.bottom }), `${from} → ${to}`);
  }
});

test("recorded circle bounds equal paper's stroke bounds", () => {
  for (const [center, radius, border] of [[[5, 5], 3, 2], [[100, 40], 0.5, 0], [[-3, 7], 12, 1.5]]) {
    const circle = new scope.Path.Circle(new scope.Point(center), radius);
    circle.fillColor = "#ffffff";
    circle.strokeColor = border > 0 ? "#000000" : null;
    circle.strokeWidth = border;
    rememberCircleBounds(circle, center, radius, border);
    const b = circle.strokeBounds;
    const known = itemBounds(circle);
    for (const side of ["left", "top", "right", "bottom"]) assert.ok(Math.abs(known[side] - b[side]) < 1e-9, side);
    circle.remove();
  }
});

test("items drawn without recorded bounds are measured once", () => {
  const square = new Path.Rectangle({ from: [2, 3], to: [6, 8], strokeColor: "#000000", strokeWidth: 2 });
  const { left, top, right, bottom } = itemBounds(square);
  assert.ok(left <= 1 && top <= 2 && right >= 7 && bottom >= 9);
  assert.ok(left > 0 && bottom < 10);
  assert.equal(itemBounds(square), itemBounds(square));
});
