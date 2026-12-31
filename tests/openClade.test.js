import assert from "node:assert/strict";
import test from "node:test";
import { annotationsFromNewick } from "../src/cladeAnnotations.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { timeScale, timeTreeInfo } from "../src/model/timeTree.js";
import { collectLeaves } from "../src/model/tree.js";
import { openClade } from "../src/state/openClade.js";
import { createEditorHistoryReducer } from "../src/state/editorHistory.js";

const newick = "((E:1,F:1)80:3,(((A:1,B:1)90:1,C:2)95:1,D:3)99:1);";

function nodeWithTips(root, tips) {
  const names = (node) => collectLeaves(node).map((leaf) => leaf.name).sort().join("");
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (names(node) === tips) return node.id;
    pending.push(...node.children);
  }
  return null;
}

function editor(source = newick, fields = {}) {
  return {
    treeTabs: [{ id: "tree", fileId: "file", name: "Whole", source: "whole.nwk", newick: source, rooted: false, isDirty: false }],
    activeTreeId: "tree", settings: { ...createDefaultSettings(), treeX: 5, treeY: 6, treeZoom: 2 },
    datasets: [], selectedDataset: null, collapsedNodes: [], rotatedNodes: [], legends: [], notes: "About the whole tree",
    ...fields
  };
}

const openedTab = (present) => present.treeTabs.find((tab) => tab.id === present.activeTreeId);

test("the clade becomes a new unsaved file; the open one stays as it is", () => {
  const present = editor();
  const { name, update } = openClade(present, nodeWithTips(cachedNewickTree(newick), "ABCD"));
  const reduce = createEditorHistoryReducer({ isEqual: Object.is });
  const state = reduce({ present, histories: {} }, { type: "navigate", update });
  const tab = openedTab(state.present);
  assert.equal(name, "Whole clade");
  assert.equal(tab.newick, "(((A:1,B:1)90:1,C:2)95:1,D:3)99;");
  assert.equal(tab.isDirty, true);
  assert.equal(tab.filePath, undefined);
  assert.equal(state.present.notes, "");
  assert.equal(state.present.settings.treeZoom, null);
  assert.equal(state.present.treeTabs[0], present.treeTabs[0]);
  assert.equal(state.present.fileEditorStates.file.notes, "About the whole tree");
  assert.equal(state.present.fileEditorStates.file.settings, present.settings);
});

test("clade names go along, also those not yet in the Newick text", () => {
  const present = editor();
  const id = nodeWithTips(cachedNewickTree(newick), "ABC");
  present.treeTabs[0].cladeAnnotations = [{ nodeId: id, text: "Inner" }];
  const { name, update } = openClade(present, id);
  const tab = openedTab(update(present));
  assert.equal(name, "Inner");
  assert.deepEqual(annotationsFromNewick(tab.newick).map((item) => item.text), ["Inner"]);
  assert.equal(cachedNewickTree(tab.newick).support, "95");
});

test("collapsed and rotated nodes and dataset rows follow the clade", () => {
  const tree = cachedNewickTree(newick);
  const ab = nodeWithTips(tree, "AB");
  const dataset = { id: "d", name: "Nodes", type: "node", rows: [{ id: ab }, { id: nodeWithTips(tree, "EF") }, { id: "A|C" }] };
  const present = editor(newick, {
    collapsedNodes: [["E", "F"], ["A", "B"], nodeWithTips(tree, "ABCD")], rotatedNodes: [ab], datasets: [dataset]
  });
  const next = openClade(present, nodeWithTips(tree, "ABCD")).update(present);
  const newAb = nodeWithTips(cachedNewickTree(openedTab(next).newick), "AB");
  assert.deepEqual(next.collapsedNodes, [["A", "B"]]);
  assert.deepEqual(next.rotatedNodes, [newAb]);
  assert.deepEqual(next.datasets[0].rows, [{ id: newAb }, { id: "A|C" }]);
  assert.equal(present.datasets[0].rows.length, 3);
});

test("node ids are followed where tip names are repeated", () => {
  const source = "(X:1,((A:1,A:1):1,(A:1,B:1):1,C:1):1);";
  const clade = cachedNewickTree(source).children.find((node) => node.children.length);
  const present = editor(source, { datasets: [{ id: "d", name: "Nodes", type: "node", rows: clade.children.map(({ id }) => ({ id })) }] });
  const next = openClade(present, clade.id).update(present);
  assert.deepEqual(next.datasets[0].rows.map((row) => row.id), cachedNewickTree(openedTab(next).newick).children.map(({ id }) => id));
});

test("nodes of a time tree keep their times", () => {
  // The clade's youngest tip is 1 older than the tree's.
  const source = "((A:1,B:2):1,C:4);";
  for (const time of [{ timeScaleMode: "root-age", timeRootAge: 40 }, { timeDirection: "date", timeOffset: 2020, timeScaleFactor: 10 }]) {
    const settings = { ...createDefaultSettings(), branchLengthsAreTime: "yes", ...time };
    const present = editor(source, { settings });
    const id = nodeWithTips(cachedNewickTree(source), "AB");
    const next = openClade(present, id).update(present);
    const before = timeTreeInfo(cachedNewickTree(source));
    const cladeTree = cachedNewickTree(openedTab(next).newick);
    const after = timeTreeInfo(cladeTree);
    assert.equal(timeScale(after, next.settings).value(after.ages.get(cladeTree.id)), timeScale(before, settings).value(before.ages.get(id)));
  }
});
