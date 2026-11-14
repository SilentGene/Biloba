import assert from "node:assert/strict";
import test from "node:test";
import { assignRectangular, slantedCollapsedMarkerPositions } from "../src/slantedLayout.js";
import { makeTree, slantedShapes, visibleTree } from "./support/slantedShapes.js";

const collapsed = { collapsed: true, children: [[], [[], []]] };

function close(actual, expected, label) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10, `${label}: ${actual} != ${expected}`);
}

function layout(shape) {
  const root = visibleTree(makeTree(shape));
  return { root, ...assignRectangular(root, true) };
}

function expectPositions(positions, expected) {
  for (const [id, [x, y]] of Object.entries(expected)) {
    close(positions.get(id).slantedRatio, x, `${id} x`);
    close(positions.get(id).leafIndex, y, `${id} y`);
  }
}

test("a cherry puts the root at the left edge between its two tips", () => {
  const { positions, slotCount } = layout([[], []]);
  assert.equal(slotCount, 2);
  expectPositions(positions, { 0: [0, 0.5], 1: [1, 0], 2: [1, 1] });
});

test("a caterpillar steps inward by the size of each nested clade", () => {
  // Tips occupy slots 0..3; the clades span 3, 2 and 1 slot widths.
  const { positions } = layout([[], [[], [[], []]]]);
  expectPositions(positions, {
    0: [0, 1.5],
    1: [1, 0],
    2: [1 / 3, 2],
    3: [1, 1],
    4: [2 / 3, 2.5],
    5: [1, 2],
    6: [1, 3]
  });
});

test("a multifurcation centres the parent on its outermost children", () => {
  const { positions } = layout([[], [[], []], []]);
  expectPositions(positions, { 0: [0, 1.5], 2: [2 / 3, 1.5] });
});

test("a collapsed clade takes three slots and its triangle continues the clade's slope", () => {
  const { root, positions, slotCount } = layout([collapsed, []]);
  assert.equal(slotCount, 4);
  const apex = positions.get(root.children[0].id);
  expectPositions(positions, { [root.id]: [0, 1.5], [root.children[0].id]: [1 / 3, 1] });
  const [top, upper, lower] = slantedCollapsedMarkerPositions(apex);
  assert.equal(top, apex);
  close(upper.slantedRatio, 1, "upper x");
  close(upper.leafIndex, 0, "upper y");
  close(lower.slantedRatio, 1, "lower x");
  close(lower.leafIndex, 2, "lower y");
});

test("collapsing a terminal clade keeps the incoming branch collinear with the spine", () => {
  const { root, positions } = layout([[collapsed, []], [[], []]]);
  const a = positions.get(root.id);
  const b = positions.get(root.children[0].id);
  const c = positions.get(root.children[0].children[0].id);
  close((b.slantedRatio - a.slantedRatio) * (c.leafIndex - b.leafIndex)
    - (c.slantedRatio - b.slantedRatio) * (b.leafIndex - a.leafIndex), 0, "cross product");
  assert.ok(c.slantedRatio < 1);
});

test("Normal and slanted layouts reserve the same slots for a collapsed clade", () => {
  const root = visibleTree(makeTree([collapsed, []]));
  assert.equal(assignRectangular(root, true).slotCount, 4);
  assert.equal(assignRectangular(root).slotCount, 4);
});

test("children always lie between their parent and the leaf line", () => {
  for (const shape of slantedShapes) {
    const { root, positions } = layout(shape);
    (function check(node) {
      const pos = positions.get(node.id);
      assert.ok(pos.slantedRatio >= 0 && pos.slantedRatio <= 1);
      for (const child of node.children) {
        assert.ok(positions.get(child.id).slantedRatio > pos.slantedRatio, "child right of parent");
        check(child);
      }
    })(root);
    close(positions.get(root.id).slantedRatio, 0, "root x");
  }
});

test("single tips and unary chains have finite coordinates", () => {
  for (const shape of [[], [[]], [[[]]]]) {
    for (const pos of assignRectangular(makeTree(shape), true).positions.values()) {
      assert.ok(Number.isFinite(pos.slantedRatio));
    }
  }
});
