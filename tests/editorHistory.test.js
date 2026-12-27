import assert from "node:assert/strict";
import test from "node:test";
import { createEditorHistoryReducer, historyForActiveFile, historyLimit } from "../src/state/editorHistory.js";

const reduce = createEditorHistoryReducer({ isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

function editorFields(notes = "") {
  return {
    settings: { branchWidth: 1 }, datasets: [], selectedDataset: null, collapsedNodes: [], rotatedNodes: [],
    legends: [], notes
  };
}

function start(tabs, activeTreeId = tabs[0]?.id ?? null) {
  return reduce({ present: { treeTabs: [], activeTreeId: null, ...editorFields() }, histories: {} }, {
    type: "navigate",
    update: (present) => ({ ...present, treeTabs: tabs, activeTreeId })
  });
}

const tab = (id, fileId, newick = "(A,B);") => ({ id, fileId, name: id, newick, isDirty: false });
const edit = (update) => ({ type: "set", update });
const navigate = (update) => ({ type: "navigate", update });
const setNotes = (notes) => edit((present) => ({ ...present, notes }));
const setNewick = (id, newick) => edit((present) => ({
  ...present,
  treeTabs: present.treeTabs.map((item) => (item.id === id ? { ...item, newick } : item))
}));
const activate = (id) => navigate((present) => ({ ...present, activeTreeId: id }));

test("switching tabs is not an undo step", () => {
  let state = start([tab("a1", "A"), tab("b1", "B")]);
  state = reduce(state, activate("b1"));
  state = reduce(state, activate("a1"));
  assert.equal(historyForActiveFile(state).past.length, 0);
});

test("each file undoes only its own edits", () => {
  let state = start([tab("a1", "A"), tab("b1", "B")]);
  state = reduce(state, setNotes("note in A"));
  state = reduce(state, activate("b1"));
  state = reduce(state, setNotes("note in B"));
  state = reduce(state, setNewick("b1", "((A,B),C);"));

  state = reduce(state, { type: "undo" });
  assert.equal(state.present.treeTabs.find((item) => item.id === "b1").newick, "(A,B);");
  assert.equal(state.present.notes, "note in B");

  state = reduce(state, activate("a1"));
  assert.equal(state.present.notes, "note in A");
  state = reduce(state, { type: "undo" });
  assert.equal(state.present.notes, "");
  assert.equal(state.present.activeTreeId, "a1");

  state = reduce(state, activate("b1"));
  assert.equal(state.present.notes, "note in B");
  assert.equal(state.present.treeTabs.find((item) => item.id === "b1").newick, "(A,B);");
});

test("redo reapplies an undone edit and a new edit clears redo", () => {
  let state = start([tab("a1", "A")]);
  state = reduce(state, setNotes("one"));
  state = reduce(state, { type: "undo" });
  state = reduce(state, { type: "redo" });
  assert.equal(state.present.notes, "one");
  state = reduce(state, { type: "undo" });
  state = reduce(state, setNotes("two"));
  assert.equal(historyForActiveFile(state).future.length, 0);
});

test("opening another file keeps existing undo history", () => {
  let state = start([tab("a1", "A")]);
  state = reduce(state, setNotes("edit"));
  state = reduce(state, navigate((present) => ({ ...present, treeTabs: [...present.treeTabs, tab("b1", "B")], activeTreeId: "b1" })));
  state = reduce(state, activate("a1"));
  assert.equal(historyForActiveFile(state).past.length, 1);
});

test("closing a file drops its history and cannot be undone", () => {
  let state = start([tab("a1", "A"), tab("b1", "B")], "b1");
  state = reduce(state, setNotes("edit in B"));
  state = reduce(state, navigate((present) => ({ ...present, treeTabs: present.treeTabs.filter((item) => item.fileId !== "B"), activeTreeId: "a1" })));
  assert.deepEqual(Object.keys(state.histories), []);
  state = reduce(state, { type: "undo" });
  assert.deepEqual(state.present.treeTabs.map((item) => item.id), ["a1"]);
});

test("undo restores the right tree of a multi-tree file and keeps tab order", () => {
  let state = start([tab("a1", "A"), tab("b1", "B"), tab("b2", "B"), tab("c1", "C")], "b2");
  state = reduce(state, setNewick("b2", "((X,Y),Z);"));
  state = reduce(state, { type: "undo" });
  assert.deepEqual(state.present.treeTabs.map((item) => item.id), ["a1", "b1", "b2", "c1"]);
  assert.equal(state.present.treeTabs.find((item) => item.id === "b2").newick, "(A,B);");
});

test("automatic adjustments (preserveDirty) are neither recorded nor marked unsaved", () => {
  let state = start([tab("a1", "A")]);
  state = reduce(state, { type: "set", preserveDirty: true, update: (present) => ({ ...present, settings: { branchWidth: 2 } }) });
  assert.equal(historyForActiveFile(state).past.length, 0);
  assert.equal(state.present.treeTabs[0].isDirty, false);
});

test("edits mark the tree unsaved; undo after saving brings the unsaved mark back", () => {
  let state = start([tab("a1", "A")]);
  state = reduce(state, setNotes("edit"));
  assert.equal(state.present.treeTabs[0].isDirty, true);
  state = reduce(state, { type: "sync-tree-file", treeId: "a1", file: { filePath: "a.nwk" }, markSaved: true });
  assert.equal(state.present.treeTabs[0].isDirty, false);
  state = reduce(state, { type: "undo" });
  assert.equal(state.present.treeTabs[0].isDirty, true);
  assert.equal(state.present.treeTabs[0].filePath, "a.nwk");
});

test("history keeps at most historyLimit steps per file", () => {
  let state = start([tab("a1", "A")]);
  for (let index = 0; index < historyLimit + 10; index += 1) state = reduce(state, setNotes(`note ${index}`));
  assert.equal(historyForActiveFile(state).past.length, historyLimit);
});

test("the trees of a file share its collapsed nodes, and undo works across trees", () => {
  let state = start([tab("a1", "A"), tab("a2", "A")]);
  state = reduce(state, edit((present) => ({ ...present, collapsedNodes: [["A", "B"]] })));
  state = reduce(state, activate("a2"));
  assert.deepEqual(state.present.collapsedNodes, [["A", "B"]]);
  state = reduce(state, { type: "undo" });
  assert.equal(state.present.activeTreeId, "a1");
  assert.deepEqual(state.present.collapsedNodes, []);
  // Redo returns to where undo was pressed (tree a2), with the edit back.
  state = reduce(state, { type: "redo" });
  assert.equal(state.present.activeTreeId, "a2");
  assert.deepEqual(state.present.collapsedNodes, [["A", "B"]]);
});

test("an edit made while the file was being saved leaves it unsaved", () => {
  const save = (state, savedPresent) => reduce(state, { type: "sync-tree-file", treeId: "a1", file: { filePath: "a.nwk" }, markSaved: true, savedPresent });
  const dirty = (state) => state.present.treeTabs.find((item) => item.id === "a1").isDirty;
  let state = start([tab("a1", "A"), tab("b1", "B")], "a1");
  state = reduce(state, setNotes("saved"));
  const written = state.present;
  assert.equal(dirty(save(state, written)), false);
  assert.equal(dirty(save(reduce(state, setNotes("later")), written)), true);
  assert.equal(dirty(save(reduce(state, setNewick("a1", "(B,A);")), written)), true);
  // Undone while saving: the state now shown is not the one in the file.
  assert.equal(dirty(save(reduce(state, { type: "undo" }), written)), true);
  // Working on another file meanwhile does not matter.
  assert.equal(dirty(save(reduce(reduce(state, activate("b1")), setNotes("B's")), written)), false);
});
