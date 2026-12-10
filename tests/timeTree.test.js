import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree, convertTreeFileToTabs, parseNewick } from "../src/io/newick.js";
import {
  formatTimeValue,
  intervalMismatch,
  intervalsMismatched,
  intervalValue,
  isTimeTree,
  nodeInterval,
  resolvedIntervalKey,
  timeScale,
  timeTreeInfo
} from "../src/model/timeTree.js";

// MCMCTree writes its FigTree.tre with UTREE, spaces and [&95%={…}] node age intervals.
const mcmcTree = `#NEXUS
BEGIN TREES;
	UTREE 1 = ((A: 0.2, B: 0.2) [&95%={0.15, 0.26}] :0.3, C: 0.5) [&95%={0.45, 0.6}];
END;
`;

// BEAST / TreeAnnotator, tips sampled at different times (not ultrametric), with a TRANSLATE table.
const beastTree = `#NEXUS
Begin trees;
	Translate
		1 A_2010,
		2 B_2015,
		3 C_2020
		;
tree TREE1 = [&R] ((1[&height=10.0,height_95%_HPD={10.0,10.0}]:2.0,2[&height=5.0,height_95%_HPD={5.0,5.0}]:7.0)[&posterior=0.98,height=12.0,height_95%_HPD={11.0,13.5},length_95%_HPD={1.0,3.0},rate=0.01]:3.0,3[&height=0.0]:15.0)[&posterior=1.0,height=15.0,height_95%_HPD={14.0,17.0}];
End;
`;

function nexusTree(content) {
  const [tab] = convertTreeFileToTabs({ name: "tree.nex", path: "/tree.nex", content }, "nexus");
  return { tab, tree: cachedNewickTree(tab.newick) };
}

function nodeByTips(tree, tips) {
  const pending = [tree];
  while (pending.length) {
    const node = pending.pop();
    const names = [];
    const walk = [node];
    while (walk.length) {
      const item = walk.pop();
      if (!item.children.length) names.push(item.name);
      item.children.forEach((child) => walk.push(child));
    }
    if (names.sort().join(",") === [...tips].sort().join(",")) return node;
    node.children.forEach((child) => pending.push(child));
  }
  return null;
}

test("an MCMCTree tree is a time tree by its 95% intervals, and opens rooted although written as UTREE", () => {
  const { tab, tree } = nexusTree(mcmcTree);
  const info = timeTreeInfo(tree);
  assert.equal(info.ageIntervalKey, "95%");
  assert.equal(info.reason, "intervals");
  assert.equal(info.ultrametric, true);
  assert.equal(info.autoTimeTree, true);
  assert.equal(tab.rooted, true);
  assert.ok(Math.abs(info.height - 0.5) < 1e-12);
  assert.ok(Math.abs(info.ages.get(tree.id) - 0.5) < 1e-12);
  const ab = nodeByTips(tree, ["A", "B"]);
  assert.ok(Math.abs(info.ages.get(ab.id) - 0.2) < 1e-12);
  assert.deepEqual(nodeInterval(ab, "95%"), [0.15, 0.26]);
  assert.deepEqual(intervalMismatch(tree, "95%"), { checked: 2, outside: 0 });
});

test("a BEAST tree with tips of different ages: height_95%_HPD is the age interval, length_95%_HPD is not", () => {
  const { tab, tree } = nexusTree(beastTree);
  const info = timeTreeInfo(tree);
  assert.equal(info.ultrametric, false);
  assert.equal(info.reason, "intervals");
  assert.equal(info.ageIntervalKey, "height_95%_HPD");
  assert.equal(tab.rooted, true);
  assert.deepEqual(info.intervalSources.map(({ key, age }) => [key, age]), [
    ["height_95%_HPD", true],
    ["length_95%_HPD", false]
  ]);
  const tipAges = Object.fromEntries([...["A_2010", "B_2015", "C_2020"]].map((name) => [name, info.ages.get(nodeByTips(tree, [name]).id)]));
  assert.deepEqual(tipAges, { A_2010: 10, B_2015: 5, C_2020: 0 });
  assert.equal(info.ages.get(nodeByTips(tree, ["A_2010", "B_2015"]).id), 12);
  assert.equal(info.ages.get(tree.id), 15);
  assert.equal(resolvedIntervalKey(info, "length_95%_HPD"), "length_95%_HPD");
  assert.equal(resolvedIntervalKey(info, "missing"), "height_95%_HPD");
  assert.equal(intervalsMismatched(intervalMismatch(tree, "height_95%_HPD")), false);
});

test("ultrametric trees without intervals are time trees; substitution trees are not", () => {
  const dated = timeTreeInfo(parseNewick("((A:1,B:1):1,C:2);"));
  assert.equal(dated.reason, "ultrametric");
  assert.equal(isTimeTree(dated), true);
  // Rounded branch lengths (MCMCTree writes 6 decimals) still count.
  assert.equal(timeTreeInfo(parseNewick("((A:1.0005,B:1):1,C:2);")).ultrametric, true);

  const substitutions = timeTreeInfo(parseNewick("((A:0.1,B:0.3):0.2,C:0.05);"));
  assert.equal(substitutions.ultrametric, false);
  assert.equal(substitutions.autoTimeTree, false);
  assert.equal(isTimeTree(substitutions, "auto"), false);
  assert.equal(isTimeTree(substitutions, "yes"), true);
  assert.equal(isTimeTree(dated, "no"), false);
  // No branch lengths: never a time tree, whatever the setting.
  assert.equal(isTimeTree(timeTreeInfo(parseNewick("((A,B),C);")), "yes"), false);
});

test("a Newick tree with age intervals opens rooted; without them its [&U] mark is kept", () => {
  const open = (content) => convertTreeFileToTabs({ name: "t.nwk", path: "/t.nwk", content }, "newick")[0];
  assert.equal(open("[&U] ((A:1,B:1)[&95%={0.8,1.2}]:1,C:2)[&95%={1.5,2.5}];").rooted, true);
  assert.equal(open("[&U] ((A:1,B:1):1,C:2);").rooted, false);
  assert.equal(open("[&U] ((A:0.1,B:0.3):0.2,C:0.05);").rooted, false);
});

test("intervals that do not hold the node ages are reported", () => {
  const tree = parseNewick("((A:0.2,B:0.2)[&95%={5,6}]:0.3,C:0.5)[&95%={7,8}];");
  const mismatch = intervalMismatch(tree, "95%");
  assert.deepEqual(mismatch, { checked: 2, outside: 2 });
  assert.equal(intervalsMismatched(mismatch), true);
});

test("interval values: two numbers, smallest first", () => {
  assert.deepEqual(intervalValue(["0.3", "0.1"]), [0.1, 0.3]);
  assert.equal(intervalValue(["0.3"]), null);
  assert.equal(intervalValue(["a", "1"]), null);
  assert.equal(intervalValue(["", "1"]), null);
  assert.equal(intervalValue("0.3"), null);
});

test("time scale: a factor or the root's age, ages before present or dates", () => {
  const info = timeTreeInfo(parseNewick("((A:1,B:1):3,C:4);"));
  const byFactor = timeScale(info, { timeScaleMode: "factor", timeScaleFactor: 100, timeOffset: 0 });
  assert.equal(byFactor.value(4), 400);
  assert.equal(byFactor.age(400), 4);
  const byRoot = timeScale(info, { timeScaleMode: "root-age", timeRootAge: 450, timeOffset: 0 });
  assert.equal(byRoot.value(4), 450);
  assert.equal(byRoot.value(1), 112.5);
  const dates = timeScale(info, { timeScaleMode: "factor", timeScaleFactor: 1, timeDirection: "date", timeOffset: 2020 });
  assert.equal(dates.value(0), 2020);
  assert.equal(dates.value(4), 2016);
  assert.equal(dates.age(2016), 4);
  // Unusable values fall back to a factor of 1 and an offset of 0.
  const fallback = timeScale(info, { timeScaleMode: "root-age", timeRootAge: null, timeScaleFactor: -1, timeOffset: "x" });
  assert.equal(fallback.value(2), 2);
});

test("time values are rounded to the chosen decimals, or to 4 significant digits", () => {
  assert.equal(formatTimeValue(0.123456, 2), "0.12");
  assert.equal(formatTimeValue(450, 1), "450.0");
  assert.equal(formatTimeValue(0.123456, null), "0.1235");
  assert.equal(formatTimeValue(450, null), "450");
  assert.equal(formatTimeValue(-0.00001, null), "-0.00001");
  assert.equal(formatTimeValue(Number.NaN, 2), "");
});

test("branch labels: node ages and intervals for time trees, decimals for numbers", async () => {
  const { nodeLabelValue, collectNodeLabelRange } = await import("../src/model/tree.js");
  const tree = parseNewick("((A:0.2,B:0.2)90[&95%={0.15,0.26}]:0.3,C:0.5)[&95%={0.45,0.6}];");
  const info = timeTreeInfo(tree);
  const ab = nodeByTips(tree, ["A", "B"]);
  const context = { ages: info.ages, scale: timeScale(info, { timeScaleFactor: 100 }), intervalKey: "95%", decimals: null };
  assert.deepEqual(nodeLabelValue(ab, "node-age", context), { text: "20", numeric: 20 });
  assert.deepEqual(nodeLabelValue(ab, "age-interval", context), { text: "[15, 26]", numeric: null });
  assert.deepEqual(nodeLabelValue(ab, "node-age", { ...context, decimals: 2 }), { text: "20.00", numeric: 20 });
  assert.deepEqual(collectNodeLabelRange(tree, "node-age", context).values, [20, 50]);
  // Not a time tree: no ages to show.
  assert.deepEqual(nodeLabelValue(ab, "node-age", { decimals: null }), { text: "", numeric: null });
  // Decimals for other numbers; null keeps today's forms.
  assert.equal(nodeLabelValue(ab, "branch-length", { decimals: null }).text, "0.3000");
  assert.equal(nodeLabelValue(ab, "branch-length", { decimals: 1 }).text, "0.3");
  assert.equal(nodeLabelValue(ab, "bootstrap", { decimals: null }).text, "90");
  assert.equal(nodeLabelValue(ab, "bootstrap", { decimals: 1 }).text, "90.0");
});
