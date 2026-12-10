import test from "node:test";
import assert from "node:assert/strict";
import { pointTowards, roundedBranchSegments, roundedCornerMaxRadius, roundedCornerRadius } from "../src/layout/roundedBranches.js";

test("the corner radius is capped by the slot height and by both sides of the corner", () => {
  const max = roundedCornerMaxRadius(20);
  assert.equal(max, 15);
  // Long sides: the cap.
  assert.equal(roundedCornerRadius([0, 100], [0, 0], [200, 0], max), 15);
  // A short vertical drop (a child just above its parent) or a short branch: that side.
  assert.equal(roundedCornerRadius([0, 6], [0, 0], [200, 0], max), 6);
  assert.equal(roundedCornerRadius([0, 100], [0, 0], [4, 0], max), 4);
  // A child level with its parent, or a zero-length branch: no corner.
  assert.equal(roundedCornerRadius([0, 0], [0, 0], [200, 0], max), 0);
  assert.equal(roundedCornerRadius([0, 100], [0, 0], [0, 0], max), 0);
});

test("a rounded branch is a quarter circle from the parent's line, then straight to the child", () => {
  const corner = [10, 0];
  const curveStart = pointTowards(corner, [10, 50], 5);
  assert.deepEqual(curveStart, [10, 5]);
  const [start, curveEnd, end] = roundedBranchSegments(curveStart, corner, [60, 0], 5);
  assert.deepEqual(start.point, [10, 5]);
  assert.deepEqual(curveEnd.point, [15, 0]);
  assert.deepEqual(end.point, [60, 0]);
  // Handles point at the corner, tangent to the vertical line and to the branch.
  assert.equal(start.handleOut[0], 0);
  assert.ok(start.handleOut[1] < 0 && start.handleOut[1] > -5);
  assert.equal(curveEnd.handleIn[1], 0);
  assert.ok(curveEnd.handleIn[0] < 0 && curveEnd.handleIn[0] > -5);
});
