import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree } from "../src/io/newick.js";
import { buildTreeIndexes, collectLeaves } from "../src/model/tree.js";
import { createNodeMatcher } from "../src/model/nodeMatching.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { datasetEffects, datasetMatchSummary, remapDatasetNodeIds } from "../src/datasets/effects.js";
import { withColoredRangeRowForNode, withManualStyleRow } from "../src/datasets/manual.js";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { manualStyleDatasetIds } from "../src/datasets/labelRules.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";

const settings = { labelColor: "#000000", labelSize: 12 };
const first = cachedNewickTree("((A:1,B:1):1,(C:1,D:1):1);");
const second = cachedNewickTree("((A:1,C:1):1,(B:1,D:1):1);");
const tipId = (tree, name) => collectLeaves(tree).find((leaf) => leaf.name === name).id;

const range = { id: "r", type: "COLORED_RANGE", name: "Ranges", enabled: true, config: { range: { color: "#00ff00" } }, rows: [{ id: "A|B", label: "AB" }] };
const symbols = { id: "s", type: "NODE", name: "Symbols", enabled: true, config: {}, rows: [{ id: "A", shape: "star", scope: "node" }, { id: "A", shape: "circle", scope: "node" }] };
const labels = { id: "l", type: "LEAF_LABEL", name: "Labels", enabled: true, rows: [{ id: "C", fontColor: "#ff0000" }] };

test("datasets style every tree they are matched to", () => {
  const datasets = [range, symbols, labels];
  const one = datasetEffects({ datasets, tree: first, settings });
  const two = datasetEffects({ datasets, tree: second, settings });
  assert.equal(one.coloredRanges.length, 1);
  assert.equal(one.coloredRanges[0].id, "r:0");
  assert.equal(one.coloredRanges[0].sourceRowIndex, 0);
  assert.equal(one.coloredRanges[0].color, "#00ff00", "dataset settings are the row defaults");
  assert.equal(one.labelStyles[0].nodeId, tipId(first, "C"));
  assert.equal(two.labelStyles[0].nodeId, tipId(second, "C"));
  // "A|B" is their closest common ancestor: a clade in the first tree, the root in the second.
  assert.notEqual(one.coloredRanges[0].nodeIds[0], two.coloredRanges[0].nodeIds[0]);
});

test("a later row replaces an earlier row's style of the same node, and switched-off datasets do nothing", () => {
  const { nodeStyles } = datasetEffects({ datasets: [symbols], tree: first, settings });
  assert.equal(nodeStyles.length, 1);
  assert.equal(nodeStyles[0].shape, "circle");
  assert.equal(datasetEffects({ datasets: [{ ...symbols, enabled: false }], tree: first, settings }).nodeStyles.length, 0);
});

test("the same rows give the same style objects' ids", () => {
  const a = datasetEffects({ datasets: [labels], tree: first, settings });
  const b = datasetEffects({ datasets: [labels], tree: first, settings });
  assert.equal(a.labelStyles[0].id, b.labelStyles[0].id);
});

test("match summaries count rows naming something", () => {
  const summary = datasetMatchSummary({ ...labels, rows: [...labels.rows, { id: "Z", fontColor: "#000000" }] }, first);
  assert.deepEqual([summary.matched, summary.unmatched], [1, 1]);
});

test("projects keep styles only as datasets, and every tree gets them back", () => {
  const tree = (name, newick) => ({ name, rooted: true, newick });
  const project = {
    trees: [tree("one", "((A:1,B:1):1,(C:1,D:1):1);"), tree("two", "((A:1,C:1):1,(B:1,D:1):1);")],
    activeTree: 0, settings: createDefaultSettings(), datasets: [range, labels], legends: [], notes: ""
  };
  const toml = projectToToml(project);
  assert.doesNotMatch(toml, /colored_ranges|label_styles|node_styles|branch_styles|\[annotations/);
  const read = readProjectToml(toml);
  read.trees.forEach((item) => {
    const effects = datasetEffects({ datasets: read.datasets, tree: cachedNewickTree(item.newick), settings });
    assert.equal(effects.coloredRanges.length, 1);
    assert.equal(effects.labelStyles.length, 1);
  });
});

test("a branch dataset styles branches, and its triangle columns style collapsed triangles", () => {
  const text = [
    "[[dataset.branch]]",
    'name = "Branches"',
    'scope = "clade"',
    'sep = "\\t"',
    'data = """',
    "id\tcolor\tline_style\twidth\tscope\ttriangle_fill",
    "A|B\t#aa0000\tDashed\t2\t\t",
    "C\t#0055ff\t\t\tnode\t",
    "C|D\t\t\t\t\t#ffeeaa",
    '"""'
  ].join("\n");
  const dataset = { id: "b", enabled: true, ...describeDataset(text) };
  assert.equal(dataset.type, "BRANCH");
  const shown = datasetEffects({ datasets: [dataset], tree: first, settings });
  const ab = buildTreeIndexes(first).parentById.get(tipId(first, "A")).id;
  const cd = buildTreeIndexes(first).parentById.get(tipId(first, "C")).id;
  assert.deepEqual(shown.branchStyles.map((style) => [style.nodeId, style.scope, style.color, style.lineStyle, style.widthFactor]), [
    [ab, "clade", "#aa0000", "dashed", 2],
    [tipId(first, "C"), "node", "#0055ff", undefined, undefined]
  ]);
  assert.deepEqual(shown.cladeStyles, [{ nodeId: cd, triangleFillColor: "#ffeeaa" }]);
  // Written back as the same table (the triangle columns only because a row uses them).
  const again = describeDataset(datasetEditableText({ ...dataset, sourceContent: null }));
  assert.deepEqual(again.rows.map((row) => [row.id, row.color, row.lineStyle, row.width, row.scope, row.triangleFill]), [
    ["A|B", "#aa0000", "dashed", 2, undefined, undefined],
    ["C", "#0055ff", undefined, undefined, "node", undefined],
    ["C|D", undefined, undefined, undefined, undefined, "#ffeeaa"]
  ]);
  assert.throws(() => describeDataset(text.replace("Dashed", "wavy")), /line_style "wavy" for A\|B must be one of solid, dashed, dotted/);
});

test("the label columns of a node dataset style a clade name, without drawing a symbol", () => {
  const text = [
    "[[dataset.node]]",
    'name = "Nodes"',
    'sep = "\\t"',
    'data = """',
    "id\tlabel_font_size\tlabel_color\tlabel_font_style\tlabel_offset_x",
    "A|B\t18\t#aa0000\tBold-Italic\t20",
    '"""'
  ].join("\n");
  const dataset = { id: "n", enabled: true, ...describeDataset(text) };
  const shown = datasetEffects({ datasets: [dataset], tree: first, settings });
  assert.equal(shown.nodeStyles.length, 0);
  const ab = buildTreeIndexes(first).parentById.get(tipId(first, "A")).id;
  assert.deepEqual(shown.cladeStyles, [{ nodeId: ab, fontSize: 18, color: "#aa0000", bold: true, italic: true, offsetX: 20 }]);
  assert.match(datasetEditableText({ ...dataset, sourceContent: null }), /label_font_size\tlabel_color\tlabel_font_style\tlabel_offset_x\tlabel_offset_y\nA\|B(\t)+18\t#aa0000\tBold-Italic\t20\t\n/);
});

test("the node dialogs write one row per node and scope into the manual datasets", () => {
  let datasets = withManualStyleRow([], "branch", "A|B", "clade", { color: "#ff0000", lineStyle: "solid", width: 1 }, "mb");
  assert.equal(datasets[0].name, "Manual branch styles");
  assert.equal(datasets[0].type, "BRANCH");
  datasets = withManualStyleRow(datasets, "branch", "A|B", "clade", { color: "#00ff00" });
  datasets = withManualStyleRow(datasets, "branch", "A|B", "node", { triangleFill: "#ffeeaa" });
  assert.deepEqual(datasets[0].rows.map((row) => [row.id, row.scope, row.color, row.triangleFill]), [
    ["A|B", "clade", "#00ff00", undefined],
    ["A|B", "node", undefined, "#ffeeaa"]
  ]);
  // A row left with nothing set goes; nothing to add leaves the datasets as they are.
  datasets = withManualStyleRow(datasets, "branch", "A|B", "node", { triangleFill: undefined });
  assert.equal(datasets[0].rows.length, 1);
  assert.equal(withManualStyleRow(datasets, "node", "C", "node", { labelFontSize: undefined }), datasets);
  const nodes = withManualStyleRow(datasets, "node", "C", "node", { shape: "star" }, "mn");
  assert.equal(nodes[1].name, "Manual node symbols");
  assert.ok(manualStyleDatasetIds(nodes).has("mn"), "manual node symbols rank above the style rules");
});

test("rerooting changes rows naming nodes by id, and removes rows whose node is gone", () => {
  const before = cachedNewickTree("((A:1,B:1):1,(C:1,D:1):1,E:1);");
  const after = cachedNewickTree("((A:1,B:1):1,E:1);");
  const match = createNodeMatcher(before, after);
  const parentOf = (tree, name) => buildTreeIndexes(tree).parentById.get(tipId(tree, name)).id;
  const abBefore = parentOf(before, "A");
  const cdBefore = parentOf(before, "C");
  const datasets = [
    { id: "n", type: "NODE", name: "By id", rows: [{ id: abBefore, shape: "star" }, { id: cdBefore, shape: "star" }, { id: "A", shape: "star" }], sourceContent: "old" },
    labels
  ];
  const oldIds = new Set(buildTreeIndexes(before).nodeById.keys());
  const { datasets: next, changes } = remapDatasetNodeIds(datasets, match, oldIds);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].removed, 1);
  assert.deepEqual(next[0].rows.map((row) => row.id), [parentOf(after, "A"), "A"]);
  assert.equal(next[0].sourceContent, null, "the TOML is rebuilt from the rows");
  assert.equal(next[1], labels, "datasets without node ids stay the same objects");
  assert.equal(remapDatasetNodeIds([labels], match, oldIds).changes.length, 0);
});

test("adding a node to a colored range adds a row after the range's row", () => {
  const next = withColoredRangeRowForNode({ ...range, rows: [...range.rows, { id: "D", label: "D" }] }, 0, "C");
  assert.deepEqual(next.rows.map((row) => [row.id, row.label]), [["A|B", "AB"], ["C", "AB"], ["D", "D"]]);
  assert.equal(withColoredRangeRowForNode(next, 0, "C"), null, "the node is already in the range");
  const shown = datasetEffects({ datasets: [next], tree: first, settings }).coloredRanges;
  assert.deepEqual(shown.map((item) => item.label), ["AB", "AB", "D"]);
});

test("a colored range's gradient comes from its row, else from the dataset's gradient setting", () => {
  const text = [
    "[[dataset.colored_range]]",
    'name = "Ranges"',
    "gradient = true",
    'sep = "\t"',
    'data = """',
    "id\trange_label\tgradient",
    "A|B\tAB\t",
    "C|D\tCD\tFALSE",
    '"""'
  ].join("\n");
  const dataset = { id: "g", enabled: true, ...describeDataset(text) };
  const shown = datasetEffects({ datasets: [dataset], tree: first, settings });
  assert.deepEqual(shown.coloredRanges.map((item) => item.gradient), [true, false]);
  const plain = datasetEffects({ datasets: [range], tree: first, settings });
  assert.equal(plain.coloredRanges[0].gradient, false, "off by default");
});
