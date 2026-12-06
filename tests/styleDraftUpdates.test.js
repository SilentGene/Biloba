import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree } from "../src/io/newick.js";
import { cladeRowTargetId, isManualBranchStyleDataset, isManualLeafLabelDataset, isManualNodeSymbolDataset } from "../src/datasets/manual.js";
import { datasetEffects } from "../src/datasets/effects.js";
import { cladeNamesWithDraft, styleDraftUpdate } from "../src/state/styleDraftUpdates.js";

const settings = { branchColor: "#000000", labelColor: "#222222", labelSize: 12 };
const newick = "((A:1,B:1):1,(C:1,D:1):1);";
const tree = cachedNewickTree(newick);
const clade = tree.children[0];
const target = cladeRowTargetId(tree, clade);
const ids = { node: "node-ds", branch: "branch-ds", leafLabel: "label-ds" };
const empty = { datasets: [], treeTabs: [{ id: "t1", newick }], activeTreeId: "t1" };
const effects = (present) => datasetEffects({ datasets: present.datasets, tree, settings });

test("range and strip dialogs are not editor updates", () => {
  assert.equal(styleDraftUpdate({ type: "range", node: clade }, {}, { target, settings }), null);
  assert.equal(styleDraftUpdate({ type: "strip", node: clade }, {}, { target, settings }), null);
  assert.equal(styleDraftUpdate(null, {}, { target, settings }), null);
});

test("a branch draft writes one Manual branch styles row the tree is styled by", () => {
  const update = styleDraftUpdate({ type: "branch", node: clade, scope: "clade" }, { color: "#ff0000", lineStyle: "dashed", widthFactor: 2 }, { target, settings, ids });
  const next = update(empty);
  const dataset = next.datasets.find(isManualBranchStyleDataset);
  assert.equal(dataset.id, "branch-ds");
  assert.deepEqual(dataset.rows, [{ id: target, color: "#ff0000", lineStyle: "dashed", width: 2, scope: "clade" }]);
  assert.ok(effects(next).branchStyles.some((style) => style.color === "#ff0000"));
  // Applying it again (a later draft) replaces the row instead of adding one.
  const again = styleDraftUpdate({ type: "branch", node: clade, scope: "clade" }, { color: "#00ff00", lineStyle: "solid", widthFactor: 1 }, { target, settings, ids })(next);
  assert.equal(again.datasets.find(isManualBranchStyleDataset).rows.length, 1);
});

test("a node symbol draft writes one Manual node symbols row", () => {
  const next = styleDraftUpdate({ type: "node", node: clade, scope: "node" }, { shape: "square", fillColor: "#ff0000", borderColor: "#000000", borderWidth: 1, size: 5 }, { target, settings, ids })(empty);
  const dataset = next.datasets.find(isManualNodeSymbolDataset);
  assert.equal(dataset.rows.length, 1);
  assert.equal(dataset.rows[0].shape, "square");
  assert.ok(effects(next).nodeStyles.length > 0);
});

test("label and text drafts go into Manual leaf labels", () => {
  const tip = tree.children[1].children[0];
  const labelled = styleDraftUpdate({ type: "label", node: clade, scope: "clade", kind: "tip" }, { color: "#ff0000", bold: true, sizeFactor: 1, text: "" }, { target, settings, ids })(empty);
  assert.equal(labelled.datasets.find(isManualLeafLabelDataset).id, "label-ds");
  assert.equal(effects(labelled).labelStyles.length, 2);
  const renamed = styleDraftUpdate({ type: "text-only", node: tip, scope: "node", kind: "tip" }, { text: "Cee" }, { target: "C", settings, ids })(labelled);
  assert.equal(renamed.datasets.filter(isManualLeafLabelDataset).length, 1);
  assert.ok(effects(renamed).labelStyles.some((style) => style.text === "Cee"));
});

test("a clade name draft names the node on the active tab and styles its text and triangle", () => {
  const draft = { text: "Clade AB", color: "#ff0000", fontSize: 14, bold: true, italic: false, offsetX: 12, offsetY: 0, triangleFillColor: "#00ff00" };
  const next = styleDraftUpdate({ type: "clade-text", node: clade }, draft, { target, settings, ids })(empty);
  assert.deepEqual(next.treeTabs[0].cladeAnnotations.map((item) => item.text), ["Clade AB"]);
  const nodeRow = next.datasets.find(isManualNodeSymbolDataset).rows[0];
  assert.equal(nodeRow.labelColor, "#ff0000");
  assert.equal(nodeRow.labelFontStyle, "Bold");
  assert.equal(nodeRow.labelFontSize, undefined, "the default size is left out");
  assert.equal(next.datasets.find(isManualBranchStyleDataset).rows[0].triangleFill, "#00ff00");
  const style = effects(next).cladeStyles.find((item) => item.nodeId === clade.id);
  assert.equal(style.color, "#ff0000");
});

test("clade names with a draft replace or remove the node's name", () => {
  const names = [{ nodeId: clade.id, cladeKey: "x", text: "Old", color: "#123456" }, { nodeId: "n-9", cladeKey: "y", text: "Other" }];
  assert.deepEqual(cladeNamesWithDraft(names, clade, "New").map((item) => item.text), ["Other", "New"]);
  assert.deepEqual(cladeNamesWithDraft(names, clade, "  ").map((item) => item.text), ["Other"]);
  assert.equal(cladeNamesWithDraft(names, clade, "New")[0].color, undefined, "only names are kept");
});
