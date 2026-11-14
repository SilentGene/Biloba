import assert from "node:assert/strict";
import test from "node:test";
import { groupTreeFiles, selectedTreeForFile } from "../src/treeFiles.js";

test("one file tab contains all and only the trees from that import", () => {
  const trees = [
    { id: "a1", fileId: "a", fileName: "trees.nwk" },
    { id: "a2", fileId: "a", fileName: "trees.nwk" },
    { id: "b1", fileId: "b", fileName: "project.toml" },
    { id: "c1", fileId: "c", fileName: "trees.nwk" }
  ];
  const files = groupTreeFiles(trees);
  assert.deepEqual(files.map((file) => file.id), ["a", "b", "c"]);
  assert.deepEqual(files.map((file) => file.trees.map((tree) => tree.id)), [["a1", "a2"], ["b1"], ["c1"]]);
  const activeFile = files.find((file) => file.trees.some((tree) => tree.id === "b1"));
  assert.deepEqual(activeFile.trees, [trees[2]]);
});

test("switching files restores its selected tree and falls back if that tree was removed", () => {
  const file = { trees: [{ id: "a1" }, { id: "a2" }] };
  assert.equal(selectedTreeForFile(file, "a2", "a1").id, "a2");
  assert.equal(selectedTreeForFile(file, "b1", "a2").id, "a2");
  assert.equal(selectedTreeForFile(file, "b1", "removed").id, "a1");
});

test("trees without an import identity remain separate files", () => {
  assert.deepEqual(groupTreeFiles([{ id: "a" }, { id: "b" }]).map((file) => file.id), ["a", "b"]);
});
