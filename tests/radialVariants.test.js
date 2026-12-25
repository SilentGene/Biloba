import assert from "node:assert/strict";
import test from "node:test";
import { cachedNewickTree } from "../src/io/newick.js";
import { assignPolar, radialVariantOf, radialVariants } from "../src/layout/radial.js";
import { defaultSettings } from "../src/model/settings.js";

// Where the tips are drawn, on a circle of radius 1 (y grows downwards, as on screen).
function tipPoints(variant) {
  const settings = { ...defaultSettings, ...radialVariants[variant] };
  const { leaves, positions } = assignPolar(cachedNewickTree("((a:1,b:1):1,c:1,(d:1,e:1):1);"), settings);
  return leaves.map((leaf) => {
    const { angle } = positions.get(leaf.id);
    return [Math.cos(angle), Math.sin(angle)].map((value) => Math.round(value * 1000) / 1000 + 0);
  });
}

test("the semicircle is the upper half, from left to right", () => {
  const points = tipPoints("semicircle");
  assert.deepEqual([points[0], points[2], points[4]], [[-1, 0], [0, -1], [1, 0]]);
});

test("the three-quarter circle runs counterclockwise from the top to the right", () => {
  const points = tipPoints("threeQuarter");
  assert.deepEqual([points[0], points[4]], [[0, -1], [1, 0]]);
  assert.ok(points[1][0] < 0, "goes to the left first");
  assert.ok(points.every(([x, y]) => !(x > 0 && y < 0)), "the upper right quarter stays empty");
});

test("the variant is told by the arc", () => {
  for (const [name, preset] of Object.entries(radialVariants)) {
    assert.equal(radialVariantOf({ ...defaultSettings, ...preset }), name);
  }
  assert.equal(radialVariantOf({ ...defaultSettings, ...radialVariants.semicircle, radialRotation: 0 }), "semicircle");
  assert.equal(radialVariantOf({ ...defaultSettings, radialArc: 345 }), "normal");
});
