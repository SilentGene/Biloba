import assert from "node:assert/strict";
import test from "node:test";
import { editorHistoryReducer, editorStateEqual, sameValue } from "../src/state/editorState.js";
import { historyForActiveFile } from "../src/state/editorHistory.js";

function snapshot(overrides = {}) {
  return {
    treeTabs: [{ id: "t1", fileId: "f1", name: "t1", newick: "(A,B);", isDirty: false }],
    activeTreeId: "t1",
    settings: { branchWidth: 1, symbolRules: [{ min: 0, max: 50 }] },
    datasets: [{ id: "d1", source: "id\tx\nA\t1" }],
    selectedDataset: "d1",
    collapsedNodeIds: new Set(["n-1", "n-2"]),
    rotatedNodeIds: new Set(),
    coloredRanges: [],
    branchStyles: [],
    labelStyles: [{ id: "s1", nodeId: "n-1", scope: "node", kind: "tip", bold: true }],
    nodeStyles: [],
    legends: [],
    notes: "",
    ...overrides
  };
}

test("sameValue compares sets by members and objects by keys in any order", () => {
  assert.equal(sameValue(new Set(["a", "b"]), new Set(["b", "a"])), true);
  assert.equal(sameValue(new Set(["a"]), new Set(["b"])), false);
  assert.equal(sameValue({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }), true);
  assert.equal(sameValue({ a: 1, b: undefined }, { a: 1 }), true);
  assert.equal(sameValue([1, 2], [2, 1]), false);
  assert.equal(sameValue(new Set(), []), false);
  assert.equal(sameValue(NaN, NaN), true);
});

test("editorStateEqual sees copies as equal and real changes as changes", () => {
  const a = snapshot();
  assert.equal(editorStateEqual(a, snapshot()), true);
  assert.equal(editorStateEqual(a, { ...a, collapsedNodeIds: new Set(["n-2", "n-1"]) }), true);
  assert.equal(editorStateEqual(a, { ...a, notes: undefined }), true);
  assert.equal(editorStateEqual(a, { ...a, collapsedNodeIds: new Set(["n-1"]) }), false);
  assert.equal(editorStateEqual(a, { ...a, settings: { ...a.settings, branchWidth: 2 } }), false);
  assert.equal(editorStateEqual(a, { ...a, labelStyles: [{ ...a.labelStyles[0], bold: false }] }), false);
  assert.equal(editorStateEqual(a, { ...a, treeTabs: [{ ...a.treeTabs[0], newick: "(B,A);" }] }), false);
  assert.equal(editorStateEqual(a, { ...a, extra: 1 }), false);
});

test("editorStateEqual ignores differences that normalizing removes", () => {
  const a = snapshot({ coloredRanges: [{ id: "r1", label: "R", nodeIds: ["n-1"] }] });
  const normalizedLooking = snapshot({
    coloredRanges: [{ id: "r1", label: "R", nodeIds: ["n-1"], color: "#d79a27" }]
  });
  assert.equal(editorStateEqual(a, normalizedLooking), true);
});

test("an edit that changes nothing adds no undo step", () => {
  let state = editorHistoryReducer({ present: snapshot(), histories: {} }, { type: "navigate", update: (present) => present });
  state = editorHistoryReducer(state, {
    type: "set",
    update: (present) => ({ ...present, labelStyles: present.labelStyles.map((style) => ({ ...style })) })
  });
  assert.equal(historyForActiveFile(state).past.length, 0);
  state = editorHistoryReducer(state, {
    type: "set",
    update: (present) => ({ ...present, collapsedNodeIds: new Set([...present.collapsedNodeIds, "n-3"]) })
  });
  assert.equal(historyForActiveFile(state).past.length, 1);
  assert.equal(state.present.treeTabs[0].isDirty, true);
});
