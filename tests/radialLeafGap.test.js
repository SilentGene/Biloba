import test from "node:test";
import assert from "node:assert/strict";
import { radialLeafAngularGap } from "../src/layout/radial.js";

const degrees = (value) => (value * 180) / Math.PI;

test("the leaf gap of a large circular tree is its real, sub-degree spacing", () => {
  // 3,297 leaves over 350°: about 0.106° apart. A floor of 1° made neighbouring strips overlap.
  const count = 3297;
  const step = (350 / (count - 1)) * (Math.PI / 180);
  const angles = Array.from({ length: count }, (_, index) => index * step);
  const gap = radialLeafAngularGap(angles, 350);
  assert.ok(Math.abs(degrees(gap) - 350 / (count - 1)) < 1e-6, `${degrees(gap)}°`);
  assert.ok(degrees(gap) < 0.11);
});

test("the gap is the smallest one, at most 7.5°, and counts the wrap of a full circle", () => {
  assert.ok(Math.abs(degrees(radialLeafAngularGap([0, 0.02, 0.05], 350)) - degrees(0.02)) < 1e-9);
  assert.equal(radialLeafAngularGap([0, Math.PI], 350), Math.PI / 24);
  // Leaves at 10° and 350° of a full circle are 20° apart across 0°, not 340°.
  const wrapped = radialLeafAngularGap([10, 350].map((d) => (d * Math.PI) / 180), 360);
  assert.equal(wrapped, Math.PI / 24);
  const close = radialLeafAngularGap([1, 359, 180].map((d) => (d * Math.PI) / 180), 360);
  assert.ok(Math.abs(degrees(close) - 2) < 1e-9);
});

test("fewer than two leaves give the default gap; leaves at one angle get the largest", () => {
  assert.equal(radialLeafAngularGap([], 350), Math.PI / 36);
  assert.equal(radialLeafAngularGap([1], 350), Math.PI / 36);
  assert.equal(radialLeafAngularGap([1, 1, 1], 200), Math.PI / 36);
  assert.equal(radialLeafAngularGap([1, 1, 1], 350), Math.PI / 24);
  assert.equal(radialLeafAngularGap([NaN, 0.5, undefined], 350), Math.PI / 36);
});
