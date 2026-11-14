import assert from "node:assert/strict";
import test from "node:test";
import { hitTriangle } from "../src/triangleHitTest.js";

test("triangle fill is clickable away from its node; empty bounding-box corners are not", () => {
  const triangle = [[0, 0], [100, -30], [100, 30]];
  assert.equal(hitTriangle([75, 10], triangle), true);
  assert.equal(hitTriangle([75, 10], [...triangle].reverse()), true);
  assert.equal(hitTriangle([10, 25], triangle), false);
  assert.equal(hitTriangle([100, 30], triangle), true);
});

test("edge tolerance and degenerate triangles do not select arbitrary empty space", () => {
  const triangle = [[0, 0], [100, -30], [100, 30]];
  assert.equal(hitTriangle([102, 0], triangle, 3), true);
  assert.equal(hitTriangle([104, 0], triangle, 3), false);
  assert.equal(hitTriangle([50, 1], [[0, 0], [100, 0], [100, 0]], 2), true);
  assert.equal(hitTriangle([50, 20], [[0, 0], [100, 0], [100, 0]], 2), false);
  assert.equal(hitTriangle([0, 0], null), false);
});

test("rotated triangle uses its actual vertices", () => {
  assert.equal(hitTriangle([10, 75], [[0, 0], [30, 100], [-30, 100]]), true);
  assert.equal(hitTriangle([25, 10], [[0, 0], [30, 100], [-30, 100]]), false);
});
