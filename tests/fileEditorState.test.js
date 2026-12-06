import assert from "node:assert/strict";
import test from "node:test";
import { reconcileFileEditorState } from "../src/fileEditorState.js";

function editor(datasets = []) {
  return {
    settings: { layout: "rectangular" }, datasets, selectedDataset: datasets[0]?.id || null,
    collapsedNodes: [], rotatedNodes: [], legends: [], notes: ""
  };
}

const treeA = { id: "a1", fileId: "a" };
const treeA2 = { id: "a2", fileId: "a" };
const treeB = { id: "b1", fileId: "b" };

test("opening another project and switching back preserves each file's datasets and appearance", () => {
  const original = {
    treeTabs: [treeA], activeTreeId: "a1", ...editor([{ id: "da", enabled: false }]),
    settings: { layout: "circular" }, collapsedNodes: [["A", "B"]], legends: [{ id: "legend-a" }], notes: "A notes"
  };
  const opened = reconcileFileEditorState(original, {
    treeTabs: [treeA, treeB], activeTreeId: "b1", ...editor([{ id: "db", enabled: true }])
  });
  assert.deepEqual(opened.datasets.map((dataset) => dataset.id), ["db"]);
  const editedB = reconcileFileEditorState(opened, { ...opened, datasets: [{ id: "db-edited" }], notes: "B notes" });
  const returnedA = reconcileFileEditorState(editedB, { ...editedB, activeTreeId: "a1" });
  for (const field of ["datasets", "settings", "collapsedNodes", "legends", "notes", "selectedDataset"]) {
    assert.deepEqual(returnedA[field], original[field]);
  }
  const returnedB = reconcileFileEditorState(returnedA, { ...returnedA, activeTreeId: "b1" });
  assert.deepEqual(returnedB.datasets, [{ id: "db-edited" }]);
  assert.equal(returnedB.notes, "B notes");
  assert.deepEqual(original.datasets, [{ id: "da", enabled: false }]);
});

test("a new Newick file starts empty and trees in the same file share that file's datasets", () => {
  const original = { treeTabs: [treeA], activeTreeId: "a1", ...editor([{ id: "da" }]) };
  const opened = reconcileFileEditorState(original, {
    treeTabs: [treeA, treeB], activeTreeId: "b1", ...editor()
  });
  assert.deepEqual(opened.datasets, []);
  const returned = reconcileFileEditorState(opened, { ...opened, treeTabs: [treeA, treeA2, treeB], activeTreeId: "a2" });
  assert.deepEqual(returned.datasets, [{ id: "da" }]);
  const edited = reconcileFileEditorState(returned, { ...returned, datasets: [{ id: "da2" }], activeTreeId: "a1" });
  assert.deepEqual(edited.datasets, [{ id: "da2" }]);
});

test("closing the active file restores the fallback file and removes the closed file's state", () => {
  const original = { treeTabs: [treeA], activeTreeId: "a1", ...editor([{ id: "da" }]) };
  const opened = reconcileFileEditorState(original, { treeTabs: [treeA, treeB], activeTreeId: "b1", ...editor([{ id: "db" }]) });
  const closed = reconcileFileEditorState(opened, { ...opened, treeTabs: [treeA], activeTreeId: "a1" });
  assert.deepEqual(closed.datasets, [{ id: "da" }]);
  assert.deepEqual(Object.keys(closed.fileEditorStates), ["a"]);
  const empty = reconcileFileEditorState(closed, { treeTabs: [], activeTreeId: null, ...editor() });
  assert.deepEqual(empty.fileEditorStates, {});
  assert.deepEqual(empty.datasets, []);
});

test("restoring history snapshots restores datasets without later edits changing older snapshots", () => {
  const before = { treeTabs: [treeA], activeTreeId: "a1", ...editor([{ id: "da" }]) };
  const opened = reconcileFileEditorState(before, { treeTabs: [treeA, treeB], activeTreeId: "b1", ...editor([{ id: "db" }]) });
  const switched = reconcileFileEditorState(opened, { ...opened, activeTreeId: "a1" });
  const edited = reconcileFileEditorState(switched, { ...switched, datasets: [] });
  assert.deepEqual(switched.datasets, [{ id: "da" }]);
  assert.deepEqual(switched.fileEditorStates.a.datasets, [{ id: "da" }]);
  assert.deepEqual(edited.datasets, []);
  const afterUndoAndSwitch = reconcileFileEditorState(switched, { ...switched, activeTreeId: "b1" });
  assert.deepEqual(afterUndoAndSwitch.datasets, [{ id: "db" }]);
});

test("the trees of a file share its edits: collapsed and rotated nodes are named by tips", () => {
  const start = { treeTabs: [treeA, treeA2], activeTreeId: "a1", ...editor([{ id: "da" }]) };
  const editedA1 = reconcileFileEditorState(start, {
    ...start, collapsedNodes: [["C", "D"]], rotatedNodes: [["A", "B"]], settings: { layout: "circular" }
  });
  const onA2 = reconcileFileEditorState(editedA1, { ...editedA1, activeTreeId: "a2" });
  assert.deepEqual(onA2.collapsedNodes, [["C", "D"]]);
  assert.deepEqual(onA2.rotatedNodes, [["A", "B"]]);
  assert.deepEqual(onA2.settings, { layout: "circular" });
  assert.deepEqual(onA2.datasets, [{ id: "da" }]);
});

test("a file's edits survive switching to another file and back", () => {
  const start = { treeTabs: [treeA, treeA2, treeB], activeTreeId: "a2", ...editor(), collapsedNodes: [["A", "B"]] };
  const onB = reconcileFileEditorState(start, { ...start, activeTreeId: "b1", ...editor() });
  assert.deepEqual(onB.collapsedNodes, []);
  const backOnA1 = reconcileFileEditorState(onB, { ...onB, activeTreeId: "a1" });
  assert.deepEqual(backOnA1.collapsedNodes, [["A", "B"]]);
});

test("with restore off, the given fields win (used by undo)", () => {
  const start = { treeTabs: [treeA, treeB], activeTreeId: "a1", ...editor(), collapsedNodes: [["A", "B"]] };
  const onB = reconcileFileEditorState(start, { ...start, activeTreeId: "b1", ...editor() });
  const undone = reconcileFileEditorState(onB, { ...onB, activeTreeId: "a1", collapsedNodes: [] }, { restore: false });
  assert.deepEqual(undone.collapsedNodes, []);
  assert.deepEqual(undone.fileEditorStates.a.collapsedNodes, []);
});
