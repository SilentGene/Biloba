import assert from "node:assert/strict";
import test from "node:test";
import { countDroppedEdits, describeDroppedEdits } from "../src/state/droppedEdits.js";

const empty = { collapsedNodeIds: new Set(), rotatedNodeIds: new Set(), coloredRanges: [], branchStyles: [], labelStyles: [], nodeStyles: [] };

test("counts only what was lost", () => {
  const before = { ...empty, collapsedNodeIds: new Set(["n-1", "n-2"]), coloredRanges: [{}, {}], labelStyles: [{}, {}, {}] };
  const after = { ...empty, coloredRanges: [{}, {}], labelStyles: [{}] };
  assert.deepEqual(countDroppedEdits(before, after), { collapsed: 2, rotated: 0, coloredRanges: 0, branchStyles: 0, labelStyles: 2, nodeStyles: 0 });
});

test("nothing lost means no message", () => {
  assert.equal(describeDroppedEdits(countDroppedEdits(empty, empty)), null);
});

test("messages read naturally for one and many", () => {
  assert.equal(
    describeDroppedEdits({ collapsed: 1 }),
    "1 collapsed clade could not be carried over to the changed tree and was removed. Undo brings it back."
  );
  assert.equal(
    describeDroppedEdits({ collapsed: 2, coloredRanges: 1, nodeStyles: 3 }),
    "2 collapsed clades, 1 colored range and 3 node styles could not be carried over to the changed tree and were removed. Undo brings them back."
  );
});
