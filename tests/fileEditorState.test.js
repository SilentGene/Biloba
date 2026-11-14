import assert from "node:assert/strict";
import test from "node:test";
import { reconcileFileEditorState } from "../src/fileEditorState.js";

function editor(datasets = []) {
  return {
    settings: { layout: "rectangular" }, datasets, selectedDataset: datasets[0]?.id || null,
    collapsedNodeIds: new Set(), rotatedNodeIds: new Set(), coloredRanges: [],
    branchStyles: [], labelStyles: [], nodeStyles: [], legends: [], notes: ""
  };
}

const treeA = { id: "a1", fileId: "a" };
const treeA2 = { id: "a2", fileId: "a" };
const treeB = { id: "b1", fileId: "b" };

test("opening another project and switching back preserves each file's datasets and appearance", () => {
  const original = {
    treeTabs: [treeA], activeTreeId: "a1", ...editor([{ id: "da", enabled: false }]),
    settings: { layout: "circular" }, labelStyles: [{ sourceDatasetId: "da", color: "red" }],
    collapsedNodeIds: new Set(["node-a"]), legends: [{ id: "legend-a" }], notes: "A notes"
  };
  const opened = reconcileFileEditorState(original, {
    treeTabs: [treeA, treeB], activeTreeId: "b1", ...editor([{ id: "db", enabled: true }])
  });
  assert.deepEqual(opened.datasets.map((dataset) => dataset.id), ["db"]);
  const editedB = reconcileFileEditorState(opened, { ...opened, datasets: [{ id: "db-edited" }], notes: "B notes" });
  const returnedA = reconcileFileEditorState(editedB, { ...editedB, activeTreeId: "a1" });
  for (const field of ["datasets", "settings", "labelStyles", "collapsedNodeIds", "legends", "notes", "selectedDataset"]) {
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

test("trees in the same file keep their own node edits but share datasets and settings", () => {
  const start = { treeTabs: [treeA, treeA2], activeTreeId: "a1", ...editor([{ id: "da" }]) };
  const editedA1 = reconcileFileEditorState(start, {
    ...start, labelStyles: [{ nodeId: "n-2", text: "RENAMED" }], collapsedNodeIds: new Set(["n-5"]), settings: { layout: "circular" }
  });
  const onA2 = reconcileFileEditorState(editedA1, { ...editedA1, activeTreeId: "a2" });
  assert.deepEqual(onA2.labelStyles, []);
  assert.deepEqual([...onA2.collapsedNodeIds], []);
  assert.deepEqual(onA2.settings, { layout: "circular" });
  assert.deepEqual(onA2.datasets, [{ id: "da" }]);

  const editedA2 = reconcileFileEditorState(onA2, { ...onA2, rotatedNodeIds: new Set(["n-1"]) });
  const backOnA1 = reconcileFileEditorState(editedA2, { ...editedA2, activeTreeId: "a1" });
  assert.deepEqual(backOnA1.labelStyles, [{ nodeId: "n-2", text: "RENAMED" }]);
  assert.deepEqual([...backOnA1.rotatedNodeIds], []);
  assert.deepEqual([...backOnA1.treeEditorStates.a2.rotatedNodeIds], ["n-1"]);
});

test("each tree's edits survive switching to another file and back", () => {
  const start = { treeTabs: [treeA, treeA2, treeB], activeTreeId: "a2", ...editor(), labelStyles: [{ nodeId: "n-1", text: "x" }] };
  const onB = reconcileFileEditorState(start, { ...start, activeTreeId: "b1" });
  const backOnA2 = reconcileFileEditorState(onB, { ...onB, activeTreeId: "a2" });
  assert.deepEqual(backOnA2.labelStyles, [{ nodeId: "n-1", text: "x" }]);
  const onA1 = reconcileFileEditorState(backOnA2, { ...backOnA2, activeTreeId: "a1" });
  assert.deepEqual(onA1.labelStyles, []);
});

test("with restore off, the given fields win (used by undo)", () => {
  const start = { treeTabs: [treeA, treeA2], activeTreeId: "a1", ...editor(), labelStyles: [{ nodeId: "n-1", text: "after" }] };
  const onA2 = reconcileFileEditorState(start, { ...start, activeTreeId: "a2" });
  const undone = reconcileFileEditorState(onA2, { ...onA2, activeTreeId: "a1", labelStyles: [] }, { restore: false });
  assert.deepEqual(undone.labelStyles, []);
  assert.deepEqual(undone.treeEditorStates.a1.labelStyles, []);
});

test("trees added together keep the edits they bring, and existing trees keep theirs", () => {
  const original = { treeTabs: [treeA], activeTreeId: "a1", ...editor(), collapsedNodeIds: new Set(["a-node"]) };
  const c1 = { id: "c1", fileId: "c" };
  const c2 = { id: "c2", fileId: "c" };
  const opened = reconcileFileEditorState(original, {
    treeTabs: [treeA, c1, c2], activeTreeId: "c1", ...editor(), collapsedNodeIds: new Set(["c1-node"]),
    treeEditorStates: {
      c2: { ...editor(), collapsedNodeIds: new Set(["c2-node"]) },
      a1: { ...editor(), collapsedNodeIds: new Set(["should-not-replace"]) }
    }
  });
  assert.deepEqual([...opened.collapsedNodeIds], ["c1-node"]);
  const second = reconcileFileEditorState(opened, { ...opened, activeTreeId: "c2" });
  assert.deepEqual([...second.collapsedNodeIds], ["c2-node"]);
  const backToA = reconcileFileEditorState(second, { ...second, activeTreeId: "a1" });
  assert.deepEqual([...backToA.collapsedNodeIds], ["a-node"]);
});
