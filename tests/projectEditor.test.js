import test from "node:test";
import assert from "node:assert/strict";
import { editorTabsFromProject, projectFromEditor } from "../src/state/projectEditor.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { nodeIdsFromRefs, refsWithIdChanges } from "../src/state/nodeSets.js";

test("a two-tree file saves both trees and opens again as two tabs sharing the file's edits", () => {
  const first = "((A,B),(C,D));";
  const second = "((A,C),(B,D));";
  const tabs = [
    { id: "t1", fileId: "f", name: "First", newick: first, rooted: true },
    { id: "t2", fileId: "f", name: "Second", newick: second, rooted: true }
  ];
  const present = {
    treeTabs: tabs, activeTreeId: "t2", settings: createDefaultSettings(), datasets: [], selectedDataset: null,
    legends: [], notes: "shared notes", collapsedNodes: [["A", "C"]], rotatedNodes: [], fileEditorStates: {}
  };
  const project = readProjectToml(projectToToml(projectFromEditor(present, tabs)));
  assert.equal(project.trees.length, 2);
  // A project always opens on its first tree.
  assert.equal(project.activeTree, 0);
  assert.equal(project.notes, "shared notes");

  const opened = editorTabsFromProject(project, { name: "file.toml", path: "/file.toml" }, "toml");
  assert.equal(opened.tabs.length, 2);
  assert.equal(new Set(opened.tabs.map((tab) => tab.fileId)).size, 1);
  assert.equal(opened.activeTreeId, opened.tabs[0].id);
  assert.equal(opened.tabs[0].source, "/file.toml");
  assert.deepEqual(opened.edits.collapsedNodes, [["A", "C"]]);
  // A and C are a clade of the second tree; in the first they span the root, which is not collapsed.
  const tips = (newick, id) => {
    const found = [];
    (function walk(node, inside) {
      const here = inside || node.id === id;
      if (!node.children.length && here) found.push(node.name);
      node.children.forEach((child) => walk(child, here));
    })(cachedNewickTree(newick), false);
    return found.sort().join(",");
  };
  assert.equal(nodeIdsFromRefs(cachedNewickTree(first), opened.edits.collapsedNodes).size, 0);
  const [inSecond] = nodeIdsFromRefs(cachedNewickTree(second), opened.edits.collapsedNodes);
  assert.equal(tips(second, inSecond), "A,C");
});

test("collapsing and expanding in one tree changes the file's list without touching other trees' nodes", () => {
  const tree = cachedNewickTree("((A,B),(C,D));");
  const elsewhere = ["X", "Y"];
  const before = nodeIdsFromRefs(tree, [elsewhere]);
  assert.equal(before.size, 0, "a node of another tree is not in this one");
  const ab = [...nodeIdsFromRefs(tree, [["A", "B"]])][0];
  const added = refsWithIdChanges(tree, [elsewhere], before, new Set([ab]));
  assert.deepEqual(added, [elsewhere, ["A", "B"]]);
  const removed = refsWithIdChanges(tree, added, new Set([ab]), new Set());
  assert.deepEqual(removed, [elsewhere]);
});
