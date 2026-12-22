import assert from "node:assert/strict";
import test from "node:test";
import { keepLegendInView, keepLegendsInView, legendDimensions, LEGEND_MIN_VISIBLE, normalizeLegend } from "../src/model/legends.js";

const view = { width: 1000, height: 700 };
const legendAt = (x, y, more = {}) => normalizeLegend({ id: "a", title: "Support", x, y, entries: [{ label: "90 and above" }], ...more });

test("a legend on the canvas, even partly, stays the same object", () => {
  const legends = [legendAt(20, 300), legendAt(-30, 650)];
  assert.equal(keepLegendsInView(legends, view), legends);
});

test("a legend outside any edge is moved until part of it shows", () => {
  const { width, height } = legendDimensions(legendAt(0, 0));
  const below = keepLegendInView(legendAt(20, 825), view);
  assert.deepEqual([below.x, below.y], [20, view.height - LEGEND_MIN_VISIBLE]);
  const right = keepLegendInView(legendAt(5000, 10), view);
  assert.deepEqual([right.x, right.y], [view.width - LEGEND_MIN_VISIBLE, 10]);
  const aboveLeft = keepLegendInView(legendAt(-5000, -5000), view);
  assert.deepEqual([aboveLeft.x + width, aboveLeft.y + height], [LEGEND_MIN_VISIBLE, LEGEND_MIN_VISIBLE]);
});

test("the stored legend is not changed, so it returns when the canvas grows", () => {
  const legend = legendAt(20, 825);
  keepLegendsInView([legend], view);
  assert.equal(legend.y, 825);
  assert.equal(keepLegendInView(legend, { width: 1000, height: 1200 }), legend);
});

test("a legend lower than the visible part shows whole", () => {
  const small = legendAt(20, 900, { showTitle: false, symbolSize: 4, textSize: 8 });
  const { height } = legendDimensions(small);
  assert.ok(height < LEGEND_MIN_VISIBLE);
  assert.equal(keepLegendInView(small, view).y + height, view.height);
});
