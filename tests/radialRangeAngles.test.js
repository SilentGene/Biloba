import test from "node:test";
import assert from "node:assert/strict";
import { createRadialTrackGeometry } from "../src/render/scene/radialTracks.js";

// 20 tips spread evenly over a full circle.
function geometry(count = 20) {
  const leaves = Array.from({ length: count }, (_, index) => ({ id: `t${index}` }));
  const positions = new Map(leaves.map((leaf, index) => [leaf.id, { angle: (index / count) * Math.PI * 2 }]));
  const geo = createRadialTrackGeometry({
    addContent() {}, cx: 0, cy: 0, datasetTrackBaseRadius: 0, leaves, positions, radialLayoutScale: 1,
    scope: {}, settings: { radialArc: 360 }, transformAroundCenter: (point) => point
  });
  return { geo, leaves, step: (Math.PI * 2) / count };
}

test("a clade's angular range reaches half way to the tips beside it", () => {
  const { geo, leaves, step } = geometry();
  const targets = leaves.slice(4, 8).map((leaf) => ({ leaf }));
  const angles = geo.radialAnglesForTargets(targets);
  assert.ok(Math.abs(angles.start - (4 * step - step / 2)) < 1e-9);
  assert.ok(Math.abs(angles.end - (7 * step + step / 2)) < 1e-9);
});

test("a single tip and a clade that wraps past angle 0 get the same half-gap padding", () => {
  const { geo, leaves, step } = geometry();
  const single = geo.radialAnglesForTargets([{ leaf: leaves[3] }]);
  assert.ok(Math.abs(single.end - single.start - step) < 1e-9);
  const wrapping = geo.radialAnglesForTargets([18, 19, 0, 1].map((index) => ({ leaf: leaves[index] })));
  assert.ok(Math.abs(wrapping.end - wrapping.start - 4 * step) < 1e-9);
});

test("a sampled set of targets still spans the whole clade when its tip ids are given", () => {
  const { geo, leaves, step } = geometry();
  const members = new Set(leaves.slice(4, 9).map((leaf) => leaf.id));
  const angles = geo.radialAnglesForTargets([{ leaf: leaves[4] }, { leaf: leaves[6] }], members);
  assert.ok(Math.abs(angles.end - angles.start - 5 * step) < 1e-9);
});
