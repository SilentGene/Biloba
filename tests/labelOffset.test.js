import test from "node:test";
import assert from "node:assert/strict";
import { createLabelOffsetter, labelOffsetFromConfig } from "../src/render/scene/labelOffset.js";
import { parseColoredRangeDataset } from "../src/datasets/parse.js";
import { coloredRangeFromRow } from "../src/datasets/effects.js";

const close = (actual, expected) => actual.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 1e-9, `${actual} ≠ ${expected}`));

test("label offsets read <prefix>_offset_x / _y, 0 when left out", () => {
  assert.deepEqual(labelOffsetFromConfig({ colname_offset_x: 3, colname_offset_y: "-2" }, "colname"), { x: 3, y: -2 });
  assert.deepEqual(labelOffsetFromConfig({}, "value"), { x: 0, y: 0 });
});

test("x is right and y down in the rectangular layout", () => {
  const offset = createLabelOffsetter({ cx: 0, cy: 0, radial: false, settings: {} });
  close(offset([10, 20], { x: 5, y: -3 }), [15, 17]);
});

test("x is outward and y round the circle in tip order in the circular layout", () => {
  const clockwise = createLabelOffsetter({ cx: 0, cy: 0, radial: true, settings: { radialClockwise: true } });
  // At angle 0 (right of the center), outward is +x; clockwise on screen (y down) is +y.
  close(clockwise([100, 0], { x: 5, y: 0 }), [105, 0]);
  close(clockwise([100, 0], { x: 0, y: 4 }), [100, 4]);
  const counter = createLabelOffsetter({ cx: 0, cy: 0, radial: true, settings: { radialClockwise: false } });
  close(counter([0, 100], { x: 0, y: 4 }), [4, 100]);
});

test("colored range names take label_offset_x / _y from the row, else from the dataset", () => {
  const dataset = parseColoredRangeDataset(`[[dataset.colored_range]]
name = "Ranges"
label_offset_x = 4
sep = "\\t"
data = """
id\trange_label\tlabel_offset_y
A|B\tOne\t-6
C\tTwo\t
"""
`);
  const [one, two] = dataset.rows.map((row) => coloredRangeFromRow(row, [], "d", dataset.config));
  assert.deepEqual([one.labelOffsetX, one.labelOffsetY], [4, -6]);
  assert.deepEqual([two.labelOffsetX, two.labelOffsetY], [4, 0]);
});
