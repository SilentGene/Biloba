import assert from "node:assert/strict";
import test from "node:test";
import { anchoredViewport, returnedViewport, smallestScale } from "../src/model/viewAnchor.js";

const center = [400, 300];
const viewport = { scale: 1.5, x: -80, y: -900 };
const rectangular = { cx: 430, cy: 345, rotation: 0, scaleX: 1, scaleY: 1, rows: { top: 66, gap: 18, count: 100 } };
const radial = { cx: 430, cy: 345, rotation: 0, scaleX: 2, scaleY: 2, rows: null };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

test("the row in the middle stays there when rows get taller or are stretched", () => {
  const row = ((center[1] - viewport.y) / viewport.scale - 66) / 18;
  const taller = anchoredViewport(viewport, rectangular, { ...rectangular, rows: { ...rectangular.rows, gap: 26 } }, center);
  assert.equal(taller.scale, viewport.scale);
  near((66 + row * 26) * taller.scale + taller.y, center[1]);
  const stretched = anchoredViewport(viewport, rectangular, { ...rectangular, scaleY: 2 }, center);
  near((345 + (66 + row * 18 - 345) * 2) * stretched.scale + stretched.y, center[1]);
  near(stretched.x, viewport.x);
});

test("turning the tree and back returns to the same view, with the zoom kept", () => {
  const turned = { ...rectangular, rotation: 90 };
  const there = anchoredViewport(viewport, rectangular, turned, center);
  assert.equal(there.scale, viewport.scale);
  const back = anchoredViewport(there, turned, rectangular, center);
  near(back.x, viewport.x);
  near(back.y, viewport.y);
});

test("a circular tree in the middle of the canvas stays there when scaled", () => {
  const centred = { scale: 0.5, x: 400 - 430 * 0.5, y: 300 - 345 * 0.5 };
  const next = anchoredViewport(centred, radial, { ...radial, scaleX: 3, scaleY: 3 }, center);
  near(next.x, centred.x);
  near(next.y, centred.y);
});

test("the view stays as it is when nothing or the number of rows changes", () => {
  assert.equal(anchoredViewport(viewport, rectangular, { ...rectangular }, center), viewport);
  const collapsed = { ...rectangular, rows: { top: 66, gap: 20, count: 80 } };
  assert.equal(anchoredViewport(viewport, rectangular, collapsed, center), viewport);
});

test("a tab returns to the view it was left at, centred on a canvas of another size", () => {
  const left = { fitKey: "n-1|rectangular", frame: rectangular, viewport, width: 800, height: 600 };
  const same = { fitKey: left.fitKey, frame: { ...rectangular }, width: 800, height: 600 };
  assert.deepEqual(returnedViewport(left, same), viewport);
  assert.deepEqual(returnedViewport(left, { ...same, width: 1000, height: 500 }), { scale: 1.5, x: 20, y: -950 });
});

test("a tab never shown, or left in another layout, has no view to return to", () => {
  const now = { fitKey: "n-1|radial", frame: radial, width: 800, height: 600 };
  assert.equal(returnedViewport(undefined, now), null);
  assert.equal(returnedViewport({ fitKey: "n-1|rectangular", frame: rectangular, viewport, width: 800, height: 600 }, now), null);
});

test("a large tree can be zoomed out until all of it is in view, others to 12%", () => {
  assert.equal(smallestScale({ width: 900, height: 1500 }, 800, 600), 0.12);
  assert.equal(smallestScale({ width: 900, height: 300000 }, 800, 600), 0.002);
});
