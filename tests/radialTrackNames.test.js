import test from "node:test";
import assert from "node:assert/strict";
import { radialTrackNameRotation } from "../src/render/scene/heatmapLabels.js";

const rad = (degrees) => (degrees * Math.PI) / 180;
const norm = (degrees) => ((degrees % 360) + 360) % 360;

test("rotation -90, arc 180, clockwise: the name below the left edge reads up, ending at the tree", () => {
  // First tip at 180°, the opening below it (smaller angles are anticlockwise, so outside is -1).
  const rotation = radialTrackNameRotation(rad(-185), rad(-180), -1);
  assert.equal(Math.round(norm(rotation)), 265);
});

test("rotation 90, arc 180, anticlockwise: the name reads towards the tree at a vertical edge", () => {
  // First tip at 0° (right), tips going anticlockwise (to smaller angles), the opening below.
  const rotation = radialTrackNameRotation(rad(5), rad(0), 1);
  assert.equal(Math.round(norm(rotation)), 275);
});

test("names that would be upside down are turned to read upright", () => {
  // Default layout, anticlockwise: first tip at 215°.
  const rotation = radialTrackNameRotation(rad(218), rad(215), 1);
  assert.equal(Math.round(norm(rotation)), 308);
  // Clockwise: first tip at -135°, reading towards the tree is already upright.
  assert.equal(Math.round(norm(radialTrackNameRotation(rad(-138), rad(-135), -1))), 312);
});
