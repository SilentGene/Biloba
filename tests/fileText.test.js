import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree, convertTreeFileToTabs } from "../src/io/newick.js";
import { activeFileText } from "../src/state/fileText.js";
import { datasetsFromText, openProject, openTrees } from "../src/state/openFile.js";
import { DOMParser } from "./support/xmlDom.js";

globalThis.DOMParser ??= DOMParser;

const empty = { treeTabs: [], activeTreeId: null, settings: {}, datasets: [], collapsedNodes: [], rotatedNodes: [], legends: [], notes: "" };
const labels = `[[dataset.leaf_label]]
name = "names"
sep = ","
data = """
id,new_label
A,Alpha
Z,Zeta
"""
`;

// A Newick file with two trees, new leaf labels, a rotated node and a note.
function editedFile() {
  const { tabs, update } = openTrees(convertTreeFileToTabs({ name: "t.nwk", path: "", content: "((A:1,B:1):1,C:2);\n((A:1,C:1):1,B:2);" }, "newick"));
  const present = update(empty);
  const datasets = datasetsFromText(labels, { name: "labels.toml", tree: cachedNewickTree(tabs[1].newick), count: 0 });
  assert.deepEqual([datasets[0].dataset.name, datasets[0].match.matched, datasets[0].match.unmatched], ["names", 1, 1]);
  return { tabs, present: { ...present, datasets: datasets.map(({ dataset }) => dataset), rotatedNodes: [["A", "B"]], notes: "kept" } };
}

const reopened = (content, format) => convertTreeFileToTabs({ name: "x", path: "", content }, format).map((tab) => tab.newick);

test("tree files hold every tree of the file, each with its own edits", () => {
  const { present, tabs } = editedFile();
  for (const format of ["newick", "nexus"]) {
    const [first, second] = reopened(activeFileText(present, tabs, format), format);
    assert.match(first, /\(\(B:1,Alpha:1\):1,C:2\)/, format);
    assert.match(second, /\(\(Alpha:1,C:1\):1,B:2\)/, format);
  }
  assert.throws(() => activeFileText(present, tabs, "phyloxml"), /2 trees/);
  for (const format of ["phyloxml", "nexml", "phyjson"]) {
    assert.match(reopened(activeFileText(present, tabs.slice(0, 1), format), format)[0], /Alpha/, format);
  }
  assert.throws(() => activeFileText(present, tabs, "docx"), /Unsupported source format/);
});

test("project files keep everything, with the tree where it is shown now", () => {
  const { present, tabs } = editedFile();
  for (const format of ["toml", "biloba-nexus"]) {
    const content = activeFileText(present, tabs, format, { viewport: { x: 12.345, y: -3, scale: 1.5 } });
    const { activeTreeId, update } = openProject({ name: "p", path: "", content }, format);
    const state = update(present);
    assert.equal(state.treeTabs.length, 4, "opened beside the files already open");
    assert.equal(state.activeTreeId, activeTreeId);
    assert.deepEqual([state.notes, state.datasets.length, state.rotatedNodes], ["kept", 1, [["A", "B"]]]);
    assert.deepEqual([state.settings.treeX, state.settings.treeY, state.settings.treeZoom], [12.3, -3, 1.5]);
  }
});
