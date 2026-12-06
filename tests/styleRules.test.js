import test from "node:test";
import assert from "node:assert/strict";
import { parseNewick } from "../src/io/newick.js";
import { collectLeaves } from "../src/model/tree.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { labelPatternToken, parseLabelPattern, resolveDatasetLabelPattern } from "../src/datasets/matching.js";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { leafRowTargetId } from "../src/datasets/manual.js";
import {
  datasetsWithStyleRules,
  emptyLabelRule,
  isLabelRulesDataset,
  isSymbolRulesDataset,
  labelRuleHasStyle,
  labelRuleMatchCount,
  liveRuleEffects,
  orderStylesWithRules,
  rulesFromRows,
  rulesToRows
} from "../src/datasets/labelRules.js";
import { datasetEffects } from "../src/datasets/effects.js";
import { buildStyleIndex, stylesForNodes } from "../src/ui/canvas/styleIndex.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";

const settings = { labelColor: "#000000", labelSize: 12 };
const newick = "((Ref_A:1,ref_b:1):1,(Sample_C:1,Ref_D:1):1);";
const tree = parseNewick(newick);
const leaves = collectLeaves(tree);
const names = (tips) => tips.map((tip) => tip.name);
const idOf = (name) => leaves.find((leaf) => leaf.name === name).id;

const rule = (text, styles = {}, match = {}) => ({ ...emptyLabelRule(text), ...match, ...styles });

test("tip name patterns match original names, with and without case", () => {
  assert.deepEqual(names(resolveDatasetLabelPattern("CONTAINS==Ref", leaves)), ["Ref_A", "Ref_D"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("CONTAINS_I==ref", leaves)), ["Ref_A", "ref_b", "Ref_D"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("NOT_CONTAINS==Ref", leaves)), ["ref_b", "Sample_C"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("STARTS_WITH==Sample", leaves)), ["Sample_C"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("ENDS_WITH_I==_d", leaves)), ["Ref_D"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("EQUALS==ref_b", leaves)), ["ref_b"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("EQUALS==REF_B", leaves)), []);
  assert.deepEqual(names(resolveDatasetLabelPattern("REGEX==^Ref_[AD]$", leaves)), ["Ref_A", "Ref_D"]);
  assert.deepEqual(names(resolveDatasetLabelPattern("REGEX_I==^ref", leaves)), ["Ref_A", "ref_b", "Ref_D"]);
  assert.deepEqual(resolveDatasetLabelPattern("CONTAINS==", leaves), [], "empty text matches nothing");
  assert.deepEqual(resolveDatasetLabelPattern("REGEX==(", leaves), [], "an invalid regex matches nothing");
  assert.equal(resolveDatasetLabelPattern("Ref_A", leaves), null, "a tip name is not a pattern");
  assert.match(parseLabelPattern("REGEX==(").error, /Invalid regular expression/);
  assert.equal(labelPatternToken({ operator: "STARTS_WITH", ignoreCase: true, text: "x" }), "STARTS_WITH_I==x");
});

test("a tip whose name looks like a pattern is named by its node id", () => {
  assert.equal(leafRowTargetId({ id: "n-3", name: "STARTS_WITH==x" }), "n-3");
  assert.equal(leafRowTargetId({ id: "n-3", name: "REGEX_I==x" }), "n-3");
  assert.equal(leafRowTargetId({ id: "n-3", name: "CONTAINS_x" }), "CONTAINS_x");
});

test("a rule's label styles go to a leaf_label row and its symbol to a node row", () => {
  const rules = [
    rule("Ref", { fontColor: "#ff0000", fontStyle: "Bold", nodeShape: "star", nodeFill: "#00ff00", nodeBorderWidth: 2 }, { ignoreCase: true }),
    rule("Sample", { fontColor: "#123456" }),
    rule("Only", { nodeSize: 5 }),
    rule("Nothing"),
    rule("", { fontColor: "#000000" })
  ];
  const { labelRows, symbolRows } = rulesToRows(rules);
  assert.deepEqual(labelRows.map((row) => row.id), ["CONTAINS_I==Ref", "CONTAINS==Sample"]);
  assert.equal(labelRows[0].fontStyle, "Bold");
  assert.deepEqual(symbolRows.map((row) => row.id), ["CONTAINS_I==Ref", "CONTAINS==Only"]);
  assert.deepEqual(
    { shape: symbolRows[0].shape, fillColor: symbolRows[0].fillColor, borderWidth: symbolRows[0].borderWidth, scope: symbolRows[0].scope },
    { shape: "star", fillColor: "#00ff00", borderWidth: 2, scope: "node" }
  );
  assert.equal(labelRuleHasStyle(rules[3]), false);

  // Back to rules: the symbol row joins the rule it came from.
  const back = rulesFromRows(labelRows, symbolRows);
  assert.equal(back.length, 3);
  assert.deepEqual(
    back.map(({ key, ...item }) => item),
    [
      { operator: "CONTAINS", ignoreCase: true, text: "Ref", fontColor: "#ff0000", fontStyle: "Bold", nodeShape: "star", nodeFill: "#00ff00", nodeBorderWidth: 2 },
      { operator: "CONTAINS", ignoreCase: false, text: "Sample", fontColor: "#123456" },
      { operator: "CONTAINS", ignoreCase: false, text: "Only", nodeSize: 5 }
    ]
  );
  assert.equal(rulesFromRows([{ id: "Ref_A", fontColor: "#ff0000" }])[0].operator, "EQUALS", "a tip name becomes \"name is\"");
});

test("the rule rows are ordinary leaf_label and node dataset files", () => {
  const { labelRows, symbolRows } = rulesToRows([rule("Ref", { fontColor: "#ff0000", fontStyle: "Bold", nodeShape: "star", nodeSize: 6, nodeBorderColor: "#000000", nodeBorderWidth: 1.5 })]);
  const datasets = datasetsWithStyleRules([], { labelRows, symbolRows }, { labelId: "l", symbolId: "s" });
  const labelText = datasetEditableText(datasets[0]);
  const symbolText = datasetEditableText(datasets[1]);
  assert.match(labelText, /^id\tfont_size\tfont_style\tfont_color\tbackground_color\tnew_label$/m, "the usual leaf_label columns");
  assert.match(symbolText, /^id\tnode_size\tshape\tfill\tborder_color\tborder_width\tscope$/m, "the usual node columns");
  const labelRead = describeDataset(labelText);
  const symbolRead = describeDataset(symbolText);
  assert.equal(labelRead.type, "LEAF_LABEL");
  assert.equal(labelRead.name, "Label style rules");
  assert.equal(labelRead.rows[0].fontColor, "#ff0000");
  assert.equal(symbolRead.type, "NODE");
  assert.equal(symbolRead.name, "Symbol style rules");
  assert.deepEqual(
    { id: symbolRead.rows[0].id, shape: symbolRead.rows[0].shape, size: symbolRead.rows[0].size, borderWidth: symbolRead.rows[0].borderWidth },
    { id: "CONTAINS==Ref", shape: "star", size: 6, borderWidth: 1.5 }
  );
});

test("rules give matching tips label and symbol styles, live", () => {
  const rows = rulesToRows([
    rule("Ref", { fontColor: "#ff0000", fontStyle: "Bold", nodeFill: "#00ff00", nodeBorderColor: "#111111", nodeBorderWidth: 2 })
  ]);
  const datasets = datasetsWithStyleRules([], rows, { labelId: "l", symbolId: "s" });
  assert.ok(isLabelRulesDataset(datasets[0]));
  assert.ok(isSymbolRulesDataset(datasets[1]));
  const effects = liveRuleEffects({ datasets, tree, settings });
  assert.deepEqual(effects.labelStyles.map((style) => style.nodeId), [idOf("Ref_A"), idOf("Ref_D")]);
  assert.equal(effects.labelStyles[0].color, "#ff0000");
  assert.equal(effects.labelStyles[0].bold, true);
  assert.deepEqual(effects.nodeStyles.map((style) => style.nodeId), [idOf("Ref_A"), idOf("Ref_D")]);
  assert.equal(effects.nodeStyles[0].fillColor, "#00ff00");
  assert.equal(effects.nodeStyles[0].borderColor, "#111111");
  assert.equal(effects.nodeStyles[0].borderWidth, 2);
  assert.equal(effects.nodeStyles[0].scope, "node");
  assert.ok([...effects.labelStyles, ...effects.nodeStyles].every((style) => style.ruleStyle));

  // Another tree: the same rules match its tips.
  const other = parseNewick("(Ref_X:1,(Y:1,Ref_Z:1):1);");
  assert.equal(liveRuleEffects({ datasets, tree: other, settings }).nodeStyles.length, 2);

  // A switched-off dataset does nothing; the open window's draft stands in for the saved rules.
  const off = datasets.map((dataset) => ({ ...dataset, enabled: false }));
  const offEffects = liveRuleEffects({ datasets: off, tree, settings });
  assert.equal(offEffects.labelStyles.length + offEffects.nodeStyles.length, 0);
  const draft = rulesToRows([rule("Sample", { fontColor: "#abcdef", nodeShape: "star" })]);
  const drafted = liveRuleEffects({ datasets: off, tree, settings, draft });
  assert.deepEqual(drafted.labelStyles.map((style) => style.nodeId), [idOf("Sample_C")]);
  assert.deepEqual(drafted.nodeStyles.map((style) => style.nodeId), [idOf("Sample_C")]);
  assert.equal(liveRuleEffects({ datasets: [], tree, settings, draft }).nodeStyles.length, 1, "before the datasets exist");
});

test("other leaf_label and node datasets are matched by datasetEffects, not as rules", () => {
  const datasets = [
    { id: "a", type: "LEAF_LABEL", name: "Imported", enabled: true, rows: [{ id: "Ref_A", fontColor: "#ff0000" }] },
    { id: "b", type: "NODE", name: "Marked", enabled: true, rows: [{ id: "Ref_A", shape: "star", scope: "node" }] }
  ];
  const effects = liveRuleEffects({ datasets, tree, settings });
  assert.equal(effects.labelStyles.length + effects.nodeStyles.length, 0);
  const own = datasetEffects({ datasets, tree, settings });
  assert.deepEqual([own.labelStyles.length, own.nodeStyles.length], [1, 1]);
  assert.equal(datasetEffects({ datasets: datasetsWithStyleRules([], rulesToRows([rule("Ref", { fontColor: "#ff0000" })])), tree, settings }).labelStyles.length, 0, "rules are left to liveRuleEffects");
});

test("hand-made styles beat rules, and rules beat imported datasets", () => {
  const imported = { id: "i", nodeId: "n-1", scope: "node", sourceDatasetId: "imported" };
  const handMade = { id: "h", nodeId: "n-1", scope: "node" };
  const manual = { id: "m", nodeId: "n-1", scope: "node", sourceDatasetId: "manual" };
  const ruleStyle = { id: "r", nodeId: "n-1", scope: "node", sourceDatasetId: "rules", ruleStyle: true };
  const ordered = orderStylesWithRules([handMade, imported, manual], [ruleStyle], new Set(["manual"]));
  assert.deepEqual(ordered.map((style) => style.id), ["i", "r", "h", "m"]);
  assert.deepEqual(orderStylesWithRules([handMade, imported], [], new Set()).map((style) => style.id), ["i", "h"], "no rules: hand-made still win");
});

test("rules count their matches", () => {
  const startsWith = rule("ref", {}, { operator: "STARTS_WITH", ignoreCase: true });
  assert.deepEqual(labelRuleMatchCount(startsWith, leaves), { count: 3, error: "" });
  const broken = rule("(", {}, { operator: "REGEX" });
  assert.equal(labelRuleMatchCount(broken, leaves).count, 0);
  assert.match(labelRuleMatchCount(broken, leaves).error, /Invalid/);
});

test("the rules datasets are created, updated and removed with their rows", () => {
  const other = { id: "o", type: "HEATMAP", name: "Other", rows: [] };
  const created = datasetsWithStyleRules([other], { labelRows: [{ id: "CONTAINS==x" }], symbolRows: [] }, { labelId: "l" });
  assert.deepEqual(created.map((dataset) => dataset.name), ["Other", "Label style rules"]);
  const both = datasetsWithStyleRules(
    [other, { ...created[1], enabled: false, sourceContent: "old" }],
    { labelRows: [{ id: "CONTAINS==y" }], symbolRows: [{ id: "CONTAINS==y", shape: "star", scope: "node" }] },
    { symbolId: "s" }
  );
  assert.deepEqual(both.map((dataset) => dataset.id), ["o", "l", "s"]);
  assert.equal(both[1].enabled, true);
  assert.equal(both[1].sourceContent, null, "the TOML is rebuilt from the rows");
  assert.equal(both[2].type, "NODE");
  const symbolsOnly = datasetsWithStyleRules(both, { labelRows: [], symbolRows: both[2].rows });
  assert.deepEqual(symbolsOnly.map((dataset) => dataset.id), ["o", "s"]);
  assert.deepEqual(datasetsWithStyleRules(symbolsOnly, { labelRows: [], symbolRows: [] }), [other]);
});

test("a saved project keeps rules that match no tree yet", () => {
  const rows = rulesToRows([
    rule("Ref", { fontColor: "#ff0000", nodeShape: "star" }),
    rule("Nothing", { nodeFill: "#00ff00" })
  ]);
  const project = {
    trees: [{ name: "t", rooted: true, newick }],
    activeTree: 0, datasets: datasetsWithStyleRules([], rows), legends: [], notes: "",
    settings: createDefaultSettings()
  };
  const read = readProjectToml(projectToToml(project));
  const [labels, symbols] = read.datasets;
  assert.ok(isLabelRulesDataset(labels));
  assert.ok(isSymbolRulesDataset(symbols));
  assert.deepEqual(labels.rows.map((row) => row.id), ["CONTAINS==Ref"]);
  assert.deepEqual(symbols.rows.map((row) => row.id), ["CONTAINS==Ref", "CONTAINS==Nothing"]);
});

test("the style index finds the same styles, in the same order, as a scan", () => {
  const nodeMeta = new Map();
  (function walk(node) {
    const descendantIds = new Set();
    (function down(child) {
      descendantIds.add(child.id);
      child.children.forEach(down);
    })(node);
    nodeMeta.set(node.id, { node, descendantIds });
    node.children.forEach(walk);
  })(tree);
  const cladeNode = tree.children[0].id;
  const styles = [
    { id: 1, nodeId: idOf("Ref_A"), scope: "node" },
    { id: 2, nodeId: cladeNode, scope: "clade" },
    { id: 3, nodeId: idOf("Ref_A"), scope: "node" },
    { id: 4, nodeId: "missing", scope: "node" },
    { id: 5, nodeId: idOf("Ref_D"), scope: "node" }
  ];
  const scan = (nodeId) => styles.filter((style) => {
    const meta = nodeMeta.get(style.nodeId);
    if (!meta) return false;
    return (style.scope === "node" && style.nodeId === nodeId) || (style.scope === "clade" && meta.descendantIds.has(nodeId));
  });
  const index = buildStyleIndex(styles, nodeMeta);
  leaves.forEach((leaf) => {
    assert.deepEqual(stylesForNodes(index, [leaf.id]).map((style) => style.id), scan(leaf.id).map((style) => style.id));
  });
  assert.deepEqual(stylesForNodes(index, [idOf("Ref_A"), idOf("Ref_A")]).map((style) => style.id), [1, 2, 3]);
});
