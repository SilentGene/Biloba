import test from "node:test";
import assert from "node:assert/strict";
import { partsLostInTreeFile } from "../src/state/unsavedParts.js";
import { openedTreeSettings } from "../src/state/openedTreeSettings.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { symbolRulesForRange } from "../src/model/settings.js";
import { collectNodeLabelRange } from "../src/model/tree.js";

const trees = [{ newick: "((A:1,B:1)70:1,(C:1,D:1)95:1);" }, { newick: "((A:1,C:1)40:1,(B:1,D:1)60:1);" }];
const opened = () => ({
  settings: openedTreeSettings(trees), datasets: [], legends: [], notes: "", collapsedNodes: [], rotatedNodes: []
});

test("a tree file as opened loses nothing, also after the automatic branch label range", () => {
  const present = opened();
  assert.deepEqual(partsLostInTreeFile(present, trees), []);
  for (const { newick } of trees) {
    const range = collectNodeLabelRange(cachedNewickTree(newick), "bootstrap");
    const settings = { ...present.settings, nodeLabelMin: range.min, nodeLabelMax: range.max, symbolRules: symbolRulesForRange(range) };
    assert.deepEqual(partsLostInTreeFile({ ...present, settings }, trees), []);
  }
});

test("rotated nodes and the canvas position are not reported", () => {
  const present = opened();
  assert.deepEqual(partsLostInTreeFile({
    ...present, rotatedNodes: [["A", "B"]], settings: { ...present.settings, treeX: 5, treeY: 5, treeZoom: 2 }
  }, trees), []);
});

test("everything only a project keeps is reported", () => {
  const present = opened();
  const lost = (change) => partsLostInTreeFile({ ...present, ...change }, trees);
  assert.deepEqual(lost({ datasets: [{ id: "d" }] }), ["Datasets"]);
  assert.deepEqual(lost({ legends: [{ id: "l" }] }), ["Legends"]);
  assert.deepEqual(lost({ notes: "text" }), ["Notes"]);
  assert.deepEqual(lost({ collapsedNodes: [["A", "B"]] }), ["Collapsed clades"]);
  assert.deepEqual(lost({ settings: { ...present.settings, layout: "radial" } }), ["View settings"]);
  // A range the user narrowed is an edit.
  assert.deepEqual(lost({ settings: { ...present.settings, nodeLabelMin: 80, nodeLabelMax: 95 } }), ["View settings"]);
});
