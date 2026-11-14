import test from "node:test";
import assert from "node:assert/strict";
import { editorTabsFromProject, projectFromEditor } from "../src/state/projectEditor.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";
import { reconcileFileEditorState } from "../src/fileEditorState.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { parseNewick } from "../src/io/newick.js";

const emptyEditor = () => ({
  collapsedNodeIds: new Set(), rotatedNodeIds: new Set(), coloredRanges: [], branchStyles: [], labelStyles: [], nodeStyles: []
});

test("a two-tree file saves both trees and opens again as two tabs with their own edits", () => {
  const first = "((A,B),(C,D));";
  const second = "((A,C),(B,D));";
  const firstAB = parseNewick(first).children[0].id;
  const secondAC = parseNewick(second).children[0].id;
  const tabs = [
    { id: "t1", fileId: "f", name: "First", source: "file.nwk", newick: first, rooted: true },
    { id: "t2", fileId: "f", name: "Second", source: "file.nwk", newick: second, rooted: true }
  ];
  const present = {
    treeTabs: tabs, activeTreeId: "t2", settings: createDefaultSettings(), datasets: [], selectedDataset: null,
    legends: [], notes: "shared notes",
    ...emptyEditor(), collapsedNodeIds: new Set([secondAC]),
    treeEditorStates: { t1: { ...emptyEditor(), collapsedNodeIds: new Set([firstAB]) } },
    fileEditorStates: {}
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
  assert.deepEqual([...opened.activeEditor.collapsedNodeIds], [firstAB]);

  const empty = { treeTabs: [], activeTreeId: null, settings: createDefaultSettings(), datasets: [], legends: [], notes: "", ...emptyEditor() };
  const state = reconcileFileEditorState(empty, {
    ...empty, treeTabs: opened.tabs, activeTreeId: opened.activeTreeId, ...opened.activeEditor,
    treeEditorStates: opened.treeEditorStates
  });
  const onSecond = reconcileFileEditorState(state, { ...state, activeTreeId: opened.tabs[1].id });
  assert.deepEqual([...onSecond.collapsedNodeIds], [secondAC]);
});
