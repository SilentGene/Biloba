import test from "node:test";
import assert from "node:assert/strict";
import { axisTicks, circularAxisGeometry, niceTickStep, rectangularAxisGeometry, timeAxisProblem, timeAxisScale, timeAxisShown } from "../src/model/timeAxis.js";
import { defaultSettings } from "../src/model/settings.js";
import { timeScale, timeTreeInfo } from "../src/model/timeTree.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { openedTreeSettings } from "../src/state/openedTreeSettings.js";

test("nice tick steps are 1, 2 or 5 times a power of ten", () => {
  assert.equal(niceTickStep(100, 5), 20);
  assert.equal(niceTickStep(0.37, 6), 0.1);
  assert.equal(niceTickStep(7, 6), 2);
  assert.equal(niceTickStep(0, 6), 1);
});

test("axis ticks are multiples of the interval, with minor ticks between them", () => {
  assert.deepEqual(axisTicks(0, 1, { interval: 0.25 }).major, [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(axisTicks(0.3, 0, { interval: 0.1 }).major, [0, 0.1, 0.2, 0.3]);
  const { major, minor } = axisTicks(0, 10, { interval: 5, minorCount: 4 });
  assert.deepEqual(major, [0, 5, 10]);
  assert.deepEqual(minor, [1, 2, 3, 4, 6, 7, 8, 9]);
  // A tiny interval typed for a long axis does not make a million ticks.
  assert.ok(axisTicks(0, 1000, { interval: 0.001 }).major.length <= 501);
});

test("the axis is not drawn where branch lengths do not set positions", () => {
  assert.equal(timeAxisProblem({ ...defaultSettings, layout: "unrooted" }), "unrooted");
  assert.equal(timeAxisProblem({ ...defaultSettings, useBranchLengths: false }), "no-branch-lengths");
  assert.equal(timeAxisProblem({ ...defaultSettings, layout: "rectangular", rectangularLayoutStyle: "slanted" }), "slanted");
  assert.equal(timeAxisProblem({ ...defaultSettings, layout: "radial" }), null);
  assert.equal(timeAxisShown({ ...defaultSettings, showTimeAxis: true }), true);
  assert.equal(timeAxisShown({ ...defaultSettings, showTimeAxis: false }), false);
});

test("distance axes count from the root, time axes count ages from the youngest tip", () => {
  const settings = { ...defaultSettings, timeAxisInterval: 10 };
  const distance = timeAxisScale({ height: 30, timeMode: false, settings });
  assert.deepEqual(distance.ticks.filter((tick) => tick.major).map((tick) => [tick.value, tick.distance]), [[0, 0], [10, 10], [20, 20], [30, 30]]);

  const info = timeTreeInfo(cachedNewickTree("((A:10,B:10):20,C:30);"));
  const scale = timeScale(info, { timeScaleMode: "factor", timeScaleFactor: 1, timeDirection: "age", timeOffset: 0 });
  const time = timeAxisScale({ height: 30, timeMode: true, scale, settings: { ...settings, timeUnit: "Ma" } });
  // Age 30 is the root (distance 0), age 0 the tips (distance 30).
  const majors = time.ticks.filter((tick) => tick.major).map((tick) => [tick.label, tick.distance]).sort((a, b) => a[1] - b[1]);
  assert.deepEqual(majors, [["30", 0], ["20", 10], ["10", 20], ["0", 30]]);
  assert.equal(time.title, "Ma");

  // Dates grow towards the tips; a root age of 60 doubles every age.
  const dated = timeScale(info, { timeScaleMode: "root-age", timeRootAge: 60, timeDirection: "date", timeOffset: 2020 });
  const dates = timeAxisScale({ height: 30, timeMode: true, scale: dated, settings: { ...settings, timeAxisInterval: 20 } });
  const byDistance = dates.ticks.filter((tick) => tick.major).sort((a, b) => a.distance - b.distance);
  assert.equal(byDistance[0].label, "1960");
  assert.equal(byDistance.at(-1).label, "2020");
  assert.equal(byDistance.at(-1).distance, 30);
});

test("the rectangular axis sits below the last tip, the grid runs up to the first", () => {
  const axis = timeAxisScale({ height: 10, timeMode: false, settings: { ...defaultSettings, timeAxisInterval: 5 } });
  const geometry = rectangularAxisGeometry({
    axis, xForDistance: (distance) => 100 + distance * 10, topY: 50, bottomY: 250, leafGap: 20,
    settings: { timeAxisPosition: "below", timeAxisFontSize: 10 }
  });
  assert.ok(geometry.axisY > 250);
  assert.equal(geometry.gridBottom, geometry.axisY);
  assert.ok(geometry.gridTop < 50);
  assert.deepEqual(geometry.ticks.filter((tick) => tick.major).map((tick) => tick.x), [100, 150, 200]);
  assert.ok(geometry.box.bottom > geometry.labelY);
  const above = rectangularAxisGeometry({
    axis, xForDistance: (distance) => 100 + distance * 10, topY: 50, bottomY: 250, leafGap: 20,
    settings: { timeAxisPosition: "above", timeAxisFontSize: 10 }
  });
  assert.ok(above.axisY < 50);
  assert.equal(above.gridTop, above.axisY);
  assert.ok(above.box.top < above.labelY);
});

test("the circular axis runs along a radius in the opening", () => {
  const axis = timeAxisScale({ height: 10, timeMode: false, settings: { ...defaultSettings, timeAxisInterval: 5 } });
  const geometry = circularAxisGeometry({
    axis,
    radiusForDistance: (distance) => 20 + distance * 10,
    pointAt: (radius, angle) => [Math.cos(angle) * radius, Math.sin(angle) * radius],
    firstAngle: 0.2, lastAngle: 6, leafGap: 0.1, direction: 1, fullCircle: false,
    settings: { timeAxisFontSize: 10 }
  });
  assert.deepEqual(geometry.rings.filter((ring) => ring.major).map((ring) => ring.radius), [20, 70, 120]);
  // Along the angle a tip gap before the first tip.
  const angle = Math.atan2(geometry.axisTo[1], geometry.axisTo[0]);
  assert.ok(Math.abs(angle - 0.1) < 1e-9);
  assert.ok(Math.abs(geometry.startAngle - 0.15) < 1e-9);
  assert.ok(Math.abs(geometry.endAngle - 6.05) < 1e-9);
});

test("opening a tree with age intervals shows the time axis", () => {
  assert.equal(openedTreeSettings([{ newick: "((A:1,B:1)[&95%={0.8,1.2}]:1,C:2)[&95%={1.5,2.5}];" }]).showTimeAxis, true);
  assert.equal(openedTreeSettings([{ newick: "((A:1,B:1):1,C:2);" }]).showTimeAxis, false);
});

test("node bars run across each node from the older to the younger end of its interval", async () => {
  const { nodeAgeIntervals, nodeBarSpans } = await import("../src/model/timeTree.js");
  const tree = cachedNewickTree("((A:1,B:1)[&95%={0.8,1.4}]:1,C:2)[&95%={1.5,2.5}];");
  const info = timeTreeInfo(tree);
  const intervals = nodeAgeIntervals(tree, "95%");
  assert.equal(intervals.size, 2);
  const inner = tree.children.find((child) => child.children.length);
  // Root at distance 0 (age 2), the inner node at distance 1 (age 1).
  const distances = new Map([[tree.id, 0], [inner.id, 1]]);
  const spans = nodeBarSpans([{ id: tree.id }, { id: inner.id }, { id: "n-x", isLeaf: true }], {
    intervals, ages: info.ages, distanceOf: (id) => distances.get(id)
  });
  assert.deepEqual(spans.map((span) => [span.from, span.to].map((value) => Number(value.toFixed(6)))), [[-0.5, 0.5], [0.6, 1.2]]);
  assert.equal(openedTreeSettings([{ newick: "((A:1,B:1)[&95%={0.8,1.2}]:1,C:2)[&95%={1.5,2.5}];" }]).showNodeBars, true);
});
