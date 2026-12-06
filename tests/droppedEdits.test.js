import assert from "node:assert/strict";
import test from "node:test";
import { countDroppedEdits, describeDroppedEdits } from "../src/state/droppedEdits.js";

const empty = { collapsedNodeIds: new Set(), rotatedNodeIds: new Set() };

test("counts only what is no longer shown", () => {
  const before = { ...empty, collapsedNodeIds: new Set(["n-1", "n-2"]), rotatedNodeIds: new Set(["n-3"]) };
  const after = { ...empty, rotatedNodeIds: new Set(["n-4"]) };
  assert.deepEqual(countDroppedEdits(before, after), { collapsed: 2, rotated: 0 });
});

test("nothing lost means no message", () => {
  assert.equal(describeDroppedEdits(countDroppedEdits(empty, empty)), null);
});

test("messages read naturally for one and many", () => {
  assert.equal(
    describeDroppedEdits({ collapsed: 1 }),
    "1 collapsed clade is not in the changed tree any more. Undo brings the tree back."
  );
  assert.equal(
    describeDroppedEdits({ collapsed: 2, rotated: 1 }),
    "2 collapsed clades and 1 rotated node are not in the changed tree any more. Undo brings the tree back."
  );
});
