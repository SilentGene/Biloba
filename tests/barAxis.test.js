import test from "node:test";
import assert from "node:assert/strict";
import { barAxisPanels, barAxisTicks, barScaleMax } from "../src/datasets/barAxis.js";

const stats = { max: 40, maxSum: 70, byColumn: { a: { max: 40 }, b: { max: 12 } } };
const dataset = (style) => ({ columns: ["a", "b"], config: { general: { bar_style: style } } });

test("bar scales: grouped bars share one scale, faceted charts each have their own", () => {
  assert.equal(barScaleMax("stacked", stats), 70);
  assert.equal(barScaleMax("grouped", stats, "b"), 40);
  assert.equal(barScaleMax("faceted", stats, "b"), 12);
  assert.equal(barScaleMax("percent-stacked", stats), 100);
  assert.equal(barScaleMax("grouped", { max: 0.3, maxSum: 1, byColumn: {} }, "a"), 1);
});

test("bar axis panels: one per chart", () => {
  assert.deepEqual(barAxisPanels(dataset("stacked"), stats, 10, 60, 5), [{ start: 10, max: 70, percent: false }]);
  assert.deepEqual(barAxisPanels(dataset("percent-stacked"), stats, 0, 60, 5), [{ start: 0, max: 100, percent: true }]);
  assert.deepEqual(barAxisPanels(dataset("faceted"), stats, 10, 60, 5), [
    { start: 10, max: 40, percent: false },
    { start: 75, max: 12, percent: false }
  ]);
});

test("bar axis ticks: round values from 0 up to the scale's end", () => {
  assert.deepEqual(barAxisTicks(100, 200).map((tick) => tick.value), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(barAxisTicks(70, 200).map((tick) => tick.label), ["0", "20", "40", "60"]);
  assert.deepEqual(barAxisTicks(1, 200).map((tick) => tick.label), ["0.0", "0.2", "0.4", "0.6", "0.8", "1.0"]);
  assert.deepEqual(barAxisTicks(10, 200, { maxCount: 4 }).map((tick) => tick.label), ["0.0", "2.5", "5.0", "7.5", "10.0"]);
  assert.deepEqual(barAxisTicks(100, 200, { percent: true }).map((tick) => tick.label), ["0%", "20%", "40%", "60%", "80%", "100%"]);
  const ticks = barAxisTicks(70, 200);
  assert.equal(ticks[3].fraction, 60 / 70);
});

test("bar axis ticks: fewer ticks when the numbers would not fit", () => {
  const span = (label) => label.length * 6;
  const ticks = barAxisTicks(20000, 60, { labelSpan: span });
  const step = ticks[1].value - ticks[0].value;
  assert.ok((step / 20000) * 60 >= span(ticks.at(-1).label) + 4, `ticks ${ticks.map((tick) => tick.label)}`);
  assert.deepEqual(barAxisTicks(0, 100), []);
});
