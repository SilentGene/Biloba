import test from "node:test";
import assert from "node:assert/strict";
import { scaleBarForZoom, scaleBarMaxPixels } from "../src/model/scaleBar.js";
import { drawScaleBar } from "../src/render/scene/scaleBar.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);

test("the automatic value is the largest 1 or 5 times a power of ten that fits", () => {
  // 150 px per unit: 1 unit is 150 px, 5 units would be 750 px.
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 150, zoom: 1 }), { value: 1, length: 150 });
  // Zoomed in until 1 unit would be 300 px: 0.5, half as long.
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 150, zoom: 2 }), { value: 0.5, length: 150 });
  // 1 unit is 600 px: 0.5 would be 300 px, so 0.1.
  const zoomedIn = scaleBarForZoom({ pixelsPerUnit: 150, zoom: 4 });
  assert.equal(zoomedIn.value, 0.1);
  near(zoomedIn.length, 60);
  // Zoomed out until 1 unit is 30 px: 5.
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 150, zoom: 0.2 }), { value: 5, length: 150 });
  // 1 unit is 15 px: 10.
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 150, zoom: 0.1 }), { value: 10, length: 150 });
});

test("zooming steps through …, 10, 5, 1, 0.5, 0.1, 0.05, … and the bar stays within the limit", () => {
  const seen = [];
  for (let zoom = 0.01; zoom < 1e5; zoom *= 1.07) {
    const { value, length } = scaleBarForZoom({ pixelsPerUnit: 3.3, zoom });
    const mantissa = value / 10 ** Math.floor(Math.log10(value) + 1e-9);
    assert.ok(Math.abs(mantissa - 1) < 1e-9 || Math.abs(mantissa - 5) < 1e-9, `${value} is 1 or 5 × 10^n`);
    assert.ok(length <= scaleBarMaxPixels + 1e-6 && length > scaleBarMaxPixels / 5 - 1e-6, `length ${length}`);
    if (seen.at(-1) !== value) seen.push(value);
  }
  const from = seen.indexOf(5);
  assert.deepEqual(seen.slice(from, from + 6), [5, 1, 0.5, 0.1, 0.05, 0.01]);
  // Each step down is alternately a fifth and a half of the one before.
  const ratios = seen.slice(1).map((value, index) => Math.round(seen[index] / value));
  ratios.forEach((ratio, index) => {
    assert.ok(ratio === 2 || ratio === 5, "ratio ${ratio}");
    if (index + 1 < ratios.length) assert.notEqual(ratio, ratios[index + 1]);
  });
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 1, zoom: 200 }).value, 1);
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 1, zoom: 40 }).value, 5);
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 1e5, zoom: 1 }).value, 0.001);
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 1e4, zoom: 1 }).value, 0.01);
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 3e4, zoom: 1 }).value, 0.005);
});

test("a value set by the user is kept and the bar follows the zoom", () => {
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 100, zoom: 1, value: 0.3 }), { value: 0.3, length: 30 });
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 100, zoom: 8, value: 0.5 }), { value: 0.5, length: 400 });
  assert.equal(scaleBarForZoom({ pixelsPerUnit: 100, zoom: 1, value: null }).value, 1);
});

test("a tree without a drawable width draws no bar", () => {
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: Infinity, zoom: 1 }), { value: 1, length: 0 });
  assert.deepEqual(scaleBarForZoom({ pixelsPerUnit: 0, zoom: 1, value: 2 }), { value: 2, length: 0 });
});

test("the bar is as thick as the branches, but at least one pixel", () => {
  const widths = (scale) => drawScaleBar({
    branchWidth: 2, createLine: (from, to, style) => style.strokeWidth, createText: () => null, length: 100, scale, value: 1
  }).slice(0, 3);
  assert.deepEqual(widths(1.5), [3, 3, 3]);
  assert.deepEqual(widths(0.0025), [1, 1, 1]);
});
