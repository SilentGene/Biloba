import test from "node:test";
import assert from "node:assert/strict";
import {
  isManualLeafLabelDataset,
  leafLabelDraftForTip,
  leafLabelRowFromDraft,
  leafLabelStyleFromRow,
  leafRowTargetId,
  manualLeafLabelDatasetName,
  upsertManualLeafLabelDataset
} from "../src/datasets/manual.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { describeDataset } from "../src/datasets/parse.js";

const settings = { labelColor: "#222222", labelSize: 12 };
const tipA = { id: "n-1", name: "Homo_sapiens", children: [] };
const tipB = { id: "n-2", name: "Pan_troglodytes", children: [] };
const draft = { color: "#ff0000", background: "#fff5d6", text: "Homo_sapiens", bold: true, italic: false, sizeFactor: 1 };

test("a leaf label draft becomes a leaf_label row named by the tip", () => {
  const row = leafLabelRowFromDraft(tipA, draft, settings);
  assert.equal(row.id, "Homo_sapiens");
  assert.equal(row.fontColor, "#ff0000");
  assert.equal(row.backgroundColor, "#fff5d6");
  assert.equal(row.fontStyle, "Bold");
  assert.equal(row.fontSize, undefined, "size factor 1 keeps following the global label size");
  assert.equal(row.hasNewLabel, false, "unchanged text is not a new label");

  const scaled = leafLabelRowFromDraft(tipA, { ...draft, sizeFactor: 1.5, italic: true, text: "Human" }, settings);
  assert.equal(scaled.fontSize, 18);
  assert.equal(scaled.fontStyle, "Bold-Italic");
  assert.equal(scaled.hasNewLabel, true);
  assert.equal(scaled.newLabel, "Human");
});

test("tips whose names cannot be dataset ids are written by node id", () => {
  assert.equal(leafRowTargetId({ id: "n-3", name: "" }), "n-3");
  assert.equal(leafRowTargetId({ id: "n-3", name: "a|b" }), "n-3");
  assert.equal(leafRowTargetId({ id: "n-3", name: "CONTAINS==x" }), "n-3");
  assert.equal(leafRowTargetId({ id: "n-3", name: "n-7" }), "n-3");
});

test("the row gives the same label style as the style dialog did", () => {
  const row = leafLabelRowFromDraft(tipA, { ...draft, sizeFactor: 2 }, settings);
  const style = leafLabelStyleFromRow(row, tipA.id, "ds-1", settings);
  assert.deepEqual(
    { color: style.color, background: style.background, bold: style.bold, italic: style.italic, sizeFactor: style.sizeFactor },
    { color: "#ff0000", background: "#fff5d6", bold: true, italic: false, sizeFactor: 2 }
  );
  assert.equal(style.sourceDatasetId, "ds-1");
  assert.equal(style.hasTextOverride, undefined);
});

test("the manual dataset is created once and keeps one row per tip", () => {
  const first = upsertManualLeafLabelDataset(null, tipA, leafLabelRowFromDraft(tipA, draft, settings), "ds-1");
  assert.equal(first.name, manualLeafLabelDatasetName);
  assert.equal(first.type, "LEAF_LABEL");
  assert.ok(isManualLeafLabelDataset(first));

  const second = upsertManualLeafLabelDataset(first, tipB, leafLabelRowFromDraft(tipB, draft, settings));
  assert.equal(second.id, "ds-1");
  assert.equal(second.items, 2);

  const edited = upsertManualLeafLabelDataset({ ...second, enabled: false, sourceContent: "old" }, tipA,
    leafLabelRowFromDraft(tipA, { ...draft, color: "#0000ff" }, settings));
  assert.equal(edited.items, 2);
  assert.deepEqual(edited.rows.map((row) => row.id), ["Pan_troglodytes", "Homo_sapiens"]);
  assert.equal(edited.rows[1].fontColor, "#0000ff");
  assert.equal(edited.enabled, true, "a new edit switches the dataset back on");
  assert.equal(edited.sourceContent, null);
});

test("the manual dataset's TOML parses back to the same rows", () => {
  let dataset = upsertManualLeafLabelDataset(null, tipA, leafLabelRowFromDraft(tipA, { ...draft, sizeFactor: 1.5 }, settings), "ds-1");
  dataset = upsertManualLeafLabelDataset(dataset, tipB, leafLabelRowFromDraft(tipB, { ...draft, text: "Chimp", bold: false }, settings));
  const info = describeDataset(datasetEditableText(dataset));
  assert.equal(info.type, "LEAF_LABEL");
  assert.equal(info.name, manualLeafLabelDatasetName);
  const pick = (row) => [row.id, row.fontSize, row.fontStyle, row.fontColor, row.backgroundColor, row.hasNewLabel, row.newLabel];
  assert.deepEqual(info.rows.map(pick), dataset.rows.map(pick));
});

test("the dialog opens with the tip's current style, and applying it unchanged keeps it", () => {
  assert.deepEqual(leafLabelDraftForTip(tipA, [], settings), {
    color: "#222222", background: "", text: "Homo_sapiens", bold: false, italic: false, sizeFactor: 1
  });
  const edited = { ...draft, italic: true, sizeFactor: 1.5, text: "Human" };
  const row = leafLabelRowFromDraft(tipA, edited, settings);
  const styles = [
    { nodeId: tipA.id, scope: "node", kind: "tip", color: "#00ff00" },
    leafLabelStyleFromRow(row, tipA.id, "ds-1", settings),
    { nodeId: tipB.id, scope: "node", kind: "tip", color: "#123456" }
  ];
  const prefilled = leafLabelDraftForTip(tipA, styles, settings);
  assert.deepEqual(prefilled, edited);
  assert.deepEqual(leafLabelRowFromDraft(tipA, prefilled, settings), row);

  const noBackground = leafLabelDraftForTip(tipA, [{ nodeId: tipA.id, scope: "node", kind: "tip", bold: true }], settings);
  assert.equal(noBackground.background, "");
  assert.equal(leafLabelRowFromDraft(tipA, noBackground, settings).backgroundColor, undefined);
});

// ---- clade rows, text-only rows and the project file

import { cachedNewickTree } from "../src/io/newick.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";
import { collectLeaves } from "../src/model/tree.js";
import {
  cladeRowTargetId,
  leafLabelStylesFromRows,
  leafLabelTextRow,
  manualLeafLabelRowForTip,
  withManualLeafLabelEdits
} from "../src/datasets/manual.js";
import { datasetEffects } from "../src/datasets/effects.js";

const newick = "((A:1,B:1):1,(C:1,D:1):1);";
const parsed = cachedNewickTree(newick);
const tipNamed = (name) => collectLeaves(parsed).find((leaf) => leaf.name === name);
const emptyEditor = { datasets: [], labelStyles: [] };
// The label styles the editor's datasets give the tree (they are not stored).
const shownStyles = (editor, tree = parsed) => datasetEffects({ datasets: editor.datasets, tree, settings }).labelStyles;

test("a clade dialog writes one row for the clade and styles every tip below it", () => {
  const clade = parsed.children[0];
  const target = cladeRowTargetId(parsed, clade);
  assert.equal(target, "A|B");
  const row = leafLabelRowFromDraft(clade, { ...draft, text: "Group 1" }, settings, target);
  assert.equal(row.id, "A|B");
  assert.equal(row.hasNewLabel, true);

  const next = withManualLeafLabelEdits(emptyEditor, [{ node: clade, row }]);
  assert.equal(next.datasets.length, 1);
  assert.equal(next.datasets[0].rows.length, 1);
  assert.deepEqual(shownStyles(next).map((style) => style.nodeId).sort(), [tipNamed("A").id, tipNamed("B").id].sort());
  assert.ok(shownStyles(next).every((style) => style.sourceDatasetId === next.datasets[0].id && style.color === "#ff0000"));
});

test("text-only edits keep the tip's other manual styling and can be undone by restoring the name", () => {
  const tip = tipNamed("C");
  const styled = withManualLeafLabelEdits(emptyEditor, [{ node: tip, row: leafLabelRowFromDraft(tip, draft, settings) }]);
  const existing = manualLeafLabelRowForTip(styled.datasets[0], tip);
  const renamed = leafLabelTextRow(tip, existing, "Cee");
  assert.equal(renamed.fontColor, "#ff0000");
  assert.equal(renamed.newLabel, "Cee");
  const next = withManualLeafLabelEdits(styled, [{ node: tip, row: renamed }]);
  assert.equal(next.datasets[0].rows.length, 1);
  assert.equal(shownStyles(next).length, 1);
  assert.equal(shownStyles(next)[0].text, "Cee");

  assert.equal(leafLabelTextRow(tip, null, "C"), null, "no label change and no styling leaves no row");
  const removed = withManualLeafLabelEdits(next, [{ node: tip, row: null }]);
  assert.equal(removed.datasets[0].rows.length, 0);
  assert.equal(shownStyles(removed).length, 0);
});

test("project files do not store the manual dataset's styles, and rebuild them from its rows", () => {
  const clade = parsed.children[0];
  const tip = tipNamed("D");
  let editor = withManualLeafLabelEdits(emptyEditor, [{ node: clade, row: leafLabelRowFromDraft(clade, draft, settings, "A|B") }]);
  editor = withManualLeafLabelEdits(editor, [{ node: tip, row: leafLabelRowFromDraft(tip, { ...draft, text: "Dee" }, settings) }]);
  assert.equal(shownStyles(editor).length, 3);
  const project = {
    trees: [{ name: "t", rooted: true, newick }],
    activeTree: 0, settings: {}, datasets: editor.datasets, legends: [], notes: ""
  };
  const toml = projectToToml(project);
  assert.ok(!toml.includes("label_styles"), "no label_styles list");
  const read = readProjectToml(toml);
  const styles = shownStyles(read);
  assert.equal(styles.length, 3);
  const byName = (name) => styles.find((style) => style.nodeId === tipNamed(name).id);
  assert.equal(byName("A").color, "#ff0000");
  assert.equal(byName("D").text, "Dee");
  assert.ok(styles.every((style) => style.sourceDatasetId === read.datasets[0].id));
  assert.equal(leafLabelStylesFromRows(read.datasets[0].rows, "x", parsed, settings).length, 3);
});
