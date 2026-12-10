import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { timescaleBlocks, timescaleRowsOutside, timescaleSettings } from "../src/datasets/timescale.js";
import { datasetShownInLayout } from "../src/datasets/tracks.js";
import { summarizeDatasetMatches } from "../src/datasets/matchSummary.js";
import { circularAxisGeometry, rectangularAxisGeometry, timeAxisScale } from "../src/model/timeAxis.js";
import { defaultSettings } from "../src/model/settings.js";
import { cachedNewickTree } from "../src/io/newick.js";

const example = readFileSync(new URL("../examples/datasets/biloba_timescale.toml", import.meta.url), "utf8");

const timescale = (rows, settings = "") => `[[dataset.timescale]]
name = "Periods"
${settings}
sep = "\\t"
data = """
id\tstart\tend\tcolor\tshort_label\tlevel
${rows}
"""
`;

test("a timescale dataset reads named intervals with levels", () => {
  const info = describeDataset(example);
  assert.equal(info.type, "TIMESCALE");
  assert.equal(info.items, 4);
  assert.deepEqual(info.rows.map((row) => [row.id, row.start, row.end, row.shortLabel, row.level]), [
    ["Cenozoic", 66, 0, "Cz", 1],
    ["Paleogene", 66, 23.04, "Pg", 2],
    ["Neogene", 23.04, 2.58, "N", 2],
    ["Quaternary", 2.58, 0, "Q", 2]
  ]);
  const settings = timescaleSettings(info);
  assert.equal(settings.position, "below");
  assert.equal(settings.bandHeight, 16);
  assert.equal(settings.labelColor, "auto");
});

test("timescale rows need numbers for start and end, and whole levels", () => {
  assert.throws(() => describeDataset(timescale("K\tabc\t66\t#7FC64E\tK\t1")), /start "abc" for K must be a number/);
  assert.throws(() => describeDataset(timescale("K\t145\t66\t#7FC64E\tK\t1.5")), /level "1.5" for K must be a whole number, 1 or more/);
  assert.throws(() => describeDataset(timescale("K\t145\t66\t#7FC64E\tK\t1", 'position = "left"')), /position "left" must be one of below, above, behind/);
  // level may be left empty (1).
  assert.equal(describeDataset(timescale("K\t145\t66\t#7FC64E\t\t")).rows[0].level, 1);
});

test("a timescale is written back as it was read", () => {
  const info = { ...describeDataset(example), id: "t" };
  const again = describeDataset(datasetEditableText({ ...info, sourceContent: undefined }));
  assert.deepEqual(again.rows.map(({ id, start, end, color, shortLabel, level }) => ({ id, start, end, color, shortLabel, level })),
    info.rows.map(({ id, start, end, color, shortLabel, level }) => ({ id, start, end, color, shortLabel, level })));
  assert.equal(again.config.band.band_height, 16);
});

test("timescales are not tracks and match no tips", () => {
  const info = describeDataset(example);
  assert.equal(datasetShownInLayout(info, "unrooted"), false);
  assert.equal(datasetShownInLayout(info, "radial"), true);
  const summary = summarizeDatasetMatches(info, cachedNewickTree("(A:1,B:1);"));
  assert.deepEqual([summary.matched, summary.unmatched], [4, 0]);
  assert.deepEqual(timescaleRowsOutside(info, 30, 100).map((row) => row.id), ["Neogene", "Quaternary"]);
});

// An axis of ages from 0 (tips, distance 100) to 100 (root, distance 0), one pixel per unit.
const scale = { value: (age) => age, age: (value) => value };
const axis = timeAxisScale({ height: 100, timeMode: true, scale, settings: { ...defaultSettings, timeAxisInterval: 20 } });

test("timescale rows go between the tree and the axis, level 1 farthest out", () => {
  const blocks = timescaleBlocks([{ ...describeDataset(example), id: "t", enabled: true }]);
  const geometry = rectangularAxisGeometry({
    axis, xForDistance: (distance) => distance, topY: 0, bottomY: 200, leafGap: 20,
    settings: { timeAxisPosition: "below", timeAxisFontSize: 10 }, timescales: blocks
  });
  const band = (label) => geometry.bands.find((item) => item.label === label);
  const [cenozoic, neogene] = [band("Cenozoic"), band("Neogene")];
  // Cenozoic: ages 66–0, distances 34–100; Neogene: ages 23.04–2.58.
  assert.deepEqual([cenozoic.points[0][0], cenozoic.points[1][0]], [34, 100]);
  assert.ok(Math.abs(neogene.points[0][0] - 76.96) < 1e-9);
  // Periods (level 2) nearer the tree than the era (level 1), the axis past both.
  assert.ok(neogene.points[0][1] < cenozoic.points[0][1]);
  assert.ok(neogene.points[0][1] > 210);
  assert.ok(geometry.axisY >= cenozoic.points[2][1]);
  assert.ok(geometry.box.bottom > geometry.axisY);
});

test("timescales behind the tree draw their finest level across it", () => {
  const dataset = describeDataset(timescale("Mesozoic\t252\t66\t#67C5CA\tMz\t1\nCretaceous\t145\t66\t#7FC64E\tK\t2", 'position = "behind"'));
  const blocks = timescaleBlocks([{ ...dataset, id: "t", enabled: true }]);
  const geometry = rectangularAxisGeometry({
    axis, xForDistance: (distance) => distance, topY: 0, bottomY: 200, leafGap: 20,
    settings: { timeAxisPosition: "below", timeAxisFontSize: 10 }, timescales: blocks
  });
  assert.deepEqual(geometry.bands.map((band) => [band.label, band.behind]), [["Cretaceous", true]]);
  // Cut to the axis, which ends at the root (age 100).
  assert.deepEqual(geometry.bands[0].points.map((point) => point[0]), [0, 34, 34, 0]);
  assert.deepEqual([geometry.bands[0].points[0][1], geometry.bands[0].points[2][1]], [-10, 210]);
});

test("circular timescales run beside the axis in the opening", () => {
  const blocks = timescaleBlocks([{ ...describeDataset(example), id: "t", enabled: true }]);
  const geometry = circularAxisGeometry({
    axis,
    radiusForDistance: (distance) => 10 + distance,
    pointAt: (radius, angle) => [Math.cos(angle) * radius, Math.sin(angle) * radius],
    firstAngle: 0.2, lastAngle: 6, leafGap: 0.1, direction: 1, fullCircle: false,
    settings: { timeAxisFontSize: 10 }, timescales: blocks
  });
  assert.equal(geometry.bands.length, 4);
  // The labels of the ticks are moved past the strips (two rows of 16 px plus gaps).
  const tick = geometry.ticks.find((item) => item.label);
  const offset = Math.hypot(tick.labelPoint[0] - tick.point[0], tick.labelPoint[1] - tick.point[1]);
  assert.ok(offset > 36);
});
