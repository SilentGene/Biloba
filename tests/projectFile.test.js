import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parse as parseToml } from "smol-toml";
import { parseNewick } from "../src/io/newick.js";
import { parseNewickTree, writeNewickTree } from "../src/io/newickText.js";
import { projectToNexus, projectToToml, readProjectNexus, readProjectToml } from "../src/io/projectFile.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { createNodeRefs } from "../src/io/nodeRefs.js";
import { datasetEffects } from "../src/datasets/effects.js";

const fixture = (name) => fs.readFileSync(new URL(`./support/${name}`, import.meta.url), "utf8");

// Tip names below a node, to compare clades across trees numbered differently.
function cladeOf(newick, nodeId) {
  let found = null;
  (function walk(node) {
    if (node.id === nodeId) found = node;
    node.children.forEach(walk);
  })(parseNewick(newick));
  const names = [];
  (function leaves(node) {
    if (!node.children.length) names.push(node.name);
    node.children.forEach(leaves);
  })(found);
  return names.sort().join(",");
}

function checkFixtureProject(project) {
  assert.equal(project.trees.length, 1);
  const [tree] = project.trees;
  assert.equal(tree.name, "Fixture tree");
  assert.equal(tree.rooted, true);
  assert.equal(project.settings.layout, "radial");
  assert.equal(project.settings.branchWidth, 2.5);
  assert.equal(project.settings.labelColor, "#123456");
  assert.equal(project.settings.symbolRules.length, 1);
  assert.equal(project.settings.symbolRules[0].fillColor, "#ff0000");
  const clade = (id) => cladeOf(tree.newick, id);
  // [edits] name nodes by tips; they are matched to the tree as it is.
  const refs = createNodeRefs(cachedNewickTree(tree.newick));
  assert.deepEqual(project.collapsedNodes.map((ref) => clade(refs.fromRef(ref))), ["Delta,Epsilon"]);
  assert.deepEqual(project.rotatedNodes.map((ref) => clade(refs.fromRef(ref))), ["Alpha,Beta"]);
  // Every style is a dataset row.
  const shown = datasetEffects({ datasets: project.datasets, tree: cachedNewickTree(tree.newick), settings: { labelColor: "#123456", labelSize: 12 } });
  assert.deepEqual(shown.coloredRanges.map((range) => [range.label, clade(range.nodeIds[0])]), [["Range one", "Alpha,Beta"], ["Range one", "Gamma"]]);
  assert.equal(clade(shown.branchStyles[0].nodeId), "Delta,Epsilon,Gamma");
  assert.equal(shown.branchStyles[0].lineStyle, "dashed");
  assert.equal(shown.branchStyles[0].scope, "clade");
  assert.equal(clade(shown.labelStyles[0].nodeId), "Beta");
  assert.equal(shown.labelStyles[0].text, "Beta renamed");
  assert.equal(shown.labelStyles[0].bold, true);
  assert.equal(clade(shown.nodeStyles[0].nodeId), "Alpha,Beta,Delta,Epsilon,Gamma");
  // The clade name is the node's name in the tree; its look comes from the node and branch datasets.
  assert.equal(clade(tree.cladeAnnotations[0].nodeId), "Delta,Epsilon");
  assert.equal(tree.cladeAnnotations[0].text, "DE_clade");
  const deStyle = shown.cladeStyles.find((item) => clade(item.nodeId) === "Delta,Epsilon");
  assert.equal(deStyle.fontSize, 12);
  assert.equal(deStyle.triangleFillColor, "#ffeeaa");
  assert.equal(project.legends.length, 1);
  assert.equal(project.legends[0].entries[0].label, "one");
  assert.equal(project.notes, "First line\nSecond line");
  assert.deepEqual(project.datasets.map((dataset) => dataset.type), ["HEATMAP", "COLORED_RANGE", "BRANCH", "LEAF_LABEL", "NODE"]);
  assert.equal(project.datasets[0].name, "Abundance");
}

test("a project file is read", () => {
  checkFixtureProject(readProjectToml(fixture("project.toml")));
});

test("a project is written as the same file it was read from, with no header keys", () => {
  const original = fixture("project.toml");
  const written = projectToToml(readProjectToml(original));
  assert.equal(written, original.replace(/\r\n/g, "\n"));
  const doc = parseToml(written);
  assert.equal(doc.schema_version, undefined);
  assert.equal(doc.app, undefined);
  assert.equal(doc.active_tree, undefined);
  const project = readProjectToml(written);
  checkFixtureProject(project);
  assert.deepEqual(project.warnings, []);
  // Writing it again gives the same file.
  assert.equal(projectToToml(project).replace(/^id = .*$/gm, ""), written.replace(/^id = .*$/gm, ""));
});

test("saved nodes are named by tips, so they survive the tree being written in another order", () => {
  const written = projectToToml(readProjectToml(fixture("project.toml")));
  assert.match(written, /collapsed = \[ \[ "Delta", "Epsilon" \] \]/);
  assert.doesNotMatch(written, /"n-\d+"/);
  const reordered = written.replace(
    /^"Fixture tree" = .*$/m,
    '"Fixture tree" = "[&R] ((((Epsilon:0.07,Delta:0.05)DE_clade[&support=88]:0.2,Gamma:0.15)70:0.1,(Beta:0.2,Alpha:0.1)95:0.3));"'
  );
  checkFixtureProject(readProjectToml(reordered));
});

test("[edits] apply to every tree of the file, each matched by tips", () => {
  const base = readProjectToml(fixture("project.toml"));
  const second = { name: "Second tree", rooted: false, newick: "((Gamma,Alpha),(Beta,(Delta,Epsilon)));" };
  const project = readProjectToml(projectToToml({ ...base, trees: [base.trees[0], second], activeTree: 1 }));
  assert.equal(project.trees.length, 2);
  assert.equal(project.activeTree, 0);
  assert.equal(project.trees[1].name, "Second tree");
  assert.equal(project.trees[1].rooted, false);
  const collapsedIn = (tree) => {
    const refs = createNodeRefs(cachedNewickTree(tree.newick));
    return project.collapsedNodes.map((ref) => cladeOf(tree.newick, refs.fromRef(ref)));
  };
  assert.deepEqual(collapsedIn(project.trees[0]), ["Delta,Epsilon"]);
  assert.deepEqual(collapsedIn(project.trees[1]), ["Delta,Epsilon"]);
  assert.doesNotMatch(projectToToml(project), /^\[annotations/m);
});

test("a Nexus project lists every tree and carries the project", () => {
  const base = readProjectToml(fixture("project.toml"));
  const second = { ...base.trees[0], name: "Second tree" };
  const nexus = projectToNexus({ ...base, trees: [base.trees[0], second] });
  assert.match(nexus, /TREE 'Fixture tree' = /);
  assert.match(nexus, /TREE 'Second tree' = /);
  assert.doesNotMatch(nexus, /VERSION/);
  const project = readProjectNexus(nexus);
  assert.equal(project.trees.length, 2);
  checkFixtureProject({ ...project, trees: [project.trees[0]] });
});

test("nodes that no tree has are skipped with a warning", () => {
  const written = projectToToml(readProjectToml(fixture("project.toml")));
  const project = readProjectToml(written.replace('collapsed = [ [ "Delta", "Epsilon" ] ]', 'collapsed = [ [ "Delta", "Omega" ] ]'));
  assert.equal(project.collapsedNodes.length, 0);
  assert.equal(project.warnings.length, 1);
  assert.match(project.warnings[0], /\[edits\] collapsed: 1 node matches no tree/);
});

test("problems in a project file are reported clearly", () => {
  const written = projectToToml(readProjectToml(fixture("project.toml")));
  assert.throws(() => readProjectToml(written.replace("[view]", "[view")), /not valid TOML/);
  assert.throws(() => readProjectToml(written.replace(/^"Fixture tree" = .*$/m, '"Fixture tree" = 3')), /Tree 1 \(Fixture tree\): the Newick text must be text/);
  assert.throws(() => readProjectToml("notes = 'only notes'\n"), /no \[trees\]/);
  assert.throws(() => readProjectToml(written.replace(/^"Fixture tree" = .*$/m, '"Fixture tree" = "((A,B);"')), /Tree 1/);
});

test("text with three quotes or control characters still fits in a multi-line string", () => {
  const base = readProjectToml(fixture("project.toml"));
  const notes = "Has ''' quotes\nand a \"\"\" too\\ and a bell \u0007";
  assert.equal(readProjectToml(projectToToml({ ...base, notes })).notes, notes);
});

test("turning off tip label sampling is saved with the project view", async () => {
  const { createDefaultSettings } = await import("../src/model/settings.js");
  const project = {
    trees: [{
      name: "t", source: "t.nwk", rooted: true, newick: "((A:1,B:1):1,C:1);",
      collapsedNodeIds: [], rotatedNodeIds: [], coloredRanges: [], branchStyles: [], labelStyles: [],
      nodeStyles: [], cladeAnnotations: []
    }],
    activeTree: 0, datasets: [], legends: [], notes: "",
    settings: { ...createDefaultSettings(), sampleTipLabels: false }
  };
  const toml = projectToToml(project);
  assert.match(toml, /^sample_tip_labels = false$/m);
  assert.equal(readProjectToml(toml).settings.sampleTipLabels, false);
  const sampled = projectToToml({ ...project, settings: createDefaultSettings() });
  assert.doesNotMatch(sampled, /sample_tip_labels/);
  assert.equal(readProjectToml(sampled).settings.sampleTipLabels, true);
});

test("branch labels are written as [view.branch_label] with the source and numbered rule tables", () => {
  const base = readProjectToml(fixture("project.toml"));
  const rules = [
    { ...base.settings.symbolRules[0], id: "a", min: 0, max: 50 },
    { ...base.settings.symbolRules[0], id: "b", min: 50, max: 101, fillColor: "#00ff00" }
  ];
  const text = projectToToml({ ...base, settings: { ...base.settings, nodeLabelSource: "sh-alrt", symbolRules: rules } });
  assert.match(text, /^\[view\.branch_label\]\nsource = "sh-alrt"\n\n\[view\.branch_label\.rules\.1\]\nmin = 0\nmax = 50\n/m);
  assert.match(text, /^\[view\.branch_label\.rules\.2\]\nmin = 50\nmax = 101\n/m);
  assert.doesNotMatch(text, /symbol_rules|^node_label_source|^id = "[ab]"/m);
  const read = readProjectToml(text).settings;
  assert.equal(read.nodeLabelSource, "sh-alrt");
  assert.deepEqual(read.symbolRules.map((rule) => [rule.min, rule.max, rule.fillColor]), [[0, 50, "#ff0000"], [50, 101, "#00ff00"]]);
  assert.equal(new Set(read.symbolRules.map((rule) => rule.id)).size, 2);
  const def = projectToToml(base);
  assert.match(def, /^\[view\.branch_label\]\nsource = "bootstrap"$/m);
});

test("the tree position is written as x, y and zoom in [view] and read back", () => {
  const base = readProjectToml(fixture("project.toml"));
  assert.equal(base.settings.treeX, null);
  const text = projectToToml({ ...base, settings: { ...base.settings, treeX: 412.5, treeY: -18, treeZoom: 0.85 } });
  assert.match(text, /^\[view\]\nx = 412\.5\ny = -18\nzoom = 0\.85\nlayout = "radial"$/m);
  const read = readProjectToml(text);
  assert.deepEqual([read.settings.treeX, read.settings.treeY, read.settings.treeZoom], [412.5, -18, 0.85]);
});

test("only datasets and legends are [[array of tables]] sections; trees are named keys of [trees]", () => {
  const base = readProjectToml(fixture("project.toml"));
  const second = { ...base.trees[0], name: "tree 2" };
  const text = projectToToml({ ...base, trees: [base.trees[0], second, { ...second }] });
  assert.doesNotMatch(text, /^\[\[(?!dataset\.|legends\]\])/m);
  assert.match(text, /^\[trees\]\n"Fixture tree" = '\[&R\] \(\(Alpha/m);
  assert.match(text, /^"tree 2 \(2\)" = '/m);
  assert.match(text, /^\[edits\]\ncollapsed = /m);
  assert.match(text, /^\[\[legends\]\]\nname = "Legend"\nshow_name = true$/m);
  assert.match(text, /^\[\[dataset\.heatmap\]\]\nname = "Abundance"$/m);
  const project = readProjectToml(text);
  assert.deepEqual(project.trees.map((tree) => tree.name), ["Fixture tree", "tree 2", "tree 2 (2)"]);
  assert.equal(project.legends[0].title, "Legend");
});

test("trees written by hand as name = Newick are read in order, with no header needed", () => {
  const project = readProjectToml(`[trees]
tree_1 = '(("Alpha":0.1,"Beta":0.2)"95":0.3,(("Gamma":0.15,"Delta":0.05)"88":0.2,("Epsilon":0.07,"Zeta":0.09)"70":0.1)"80":0.1);'
"tree 2" = '((("Alpha":0.2,"Gamma":0.1)"90":0.2,("Beta":0.1,"Delta":0.3)"60":0.1)"85":0.2,("Epsilon":0.05,"Zeta":0.06)"99":0.4);'
`);
  assert.deepEqual(project.trees.map((tree) => tree.name), ["tree_1", "tree 2"]);
  assert.equal(project.activeTree, 0);
});

test("the Newick text is written without backslash escapes and read back as written", () => {
  const base = readProjectToml(fixture("project.toml"));
  for (const newick of [
    "((Alpha:0.1,Beta:0.2)95:0.3,Gamma:0.15);",
    "(('Escherichia coli K-12':0.1,Beta:0.2)95:0.3,Gamma:0.15);",
    "((Alpha:0.1,Beta:0.2)95:0.3,\"Gamma\":0.15);",
    "((Alpha:0.1,Beta:0.2)95:0.3,\n(Gamma:0.15,Delta:0.1)88:0.2);"
  ]) {
    const text = projectToToml({ ...base, trees: [{ ...base.trees[0], newick, cladeAnnotations: [] }] });
    const at = text.indexOf("\"Fixture tree\" =");
    const written = text.slice(at, text.indexOf("\n\n", at));
    assert.doesNotMatch(written.split("\n").slice(0, 1)[0], /[\\]/);
    // Written by io/newickText.js: labels quoted only when needed, so "Gamma" is read back as Gamma.
    assert.equal(readProjectToml(text).trees[0].newick, writeNewickTree(parseNewickTree(newick)));
  }
});

test("datasets of different types keep their file order, and enabled = false is kept", () => {
  const extra = [
    "",
    "[[dataset.leaf_label]]",
    "enabled = false",
    'name = "Labels"',
    'sep = "\\t"',
    'data = """',
    "id\tfont_color",
    "Alpha\t#ff0000",
    '"""',
    "",
    "[[dataset.heatmap]]",
    'name = "Second heatmap"',
    "sep = '\\s'",
    'data = """',
    "id  S3",
    "Beta 5",
    '"""',
    ""
  ].join("\n");
  const project = readProjectToml(fixture("project.toml") + extra);
  // The fixture also has the manual datasets; these three are the ones looked at.
  const own = (datasets) => datasets.filter((dataset) => !dataset.name.startsWith("Manual "));
  assert.deepEqual(own(project.datasets).map((dataset) => [dataset.name, dataset.enabled]), [["Abundance", true], ["Labels", false], ["Second heatmap", true]]);
  assert.deepEqual(own(project.datasets)[2].rows.map((row) => row.values), [{ S3: 5 }]);
  const again = readProjectToml(projectToToml(project));
  assert.deepEqual(own(again.datasets).map((dataset) => [dataset.name, dataset.type, dataset.enabled]), [
    ["Abundance", "HEATMAP", true], ["Labels", "LEAF_LABEL", false], ["Second heatmap", "HEATMAP", true]
  ]);
});

test("whether a tree is rooted is kept as [&R] / [&U] before its Newick text", () => {
  const base = readProjectToml(fixture("project.toml"));
  assert.ok(!base.trees[0].newick.startsWith("["), "the tree keeps the text without the mark");
  // A two-child root that is unrooted, and a three-child root that is rooted (rerooted at a node).
  const unrooted = { ...base.trees[0], name: "u", rooted: false };
  const rooted = { ...base.trees[0], name: "r", rooted: true, newick: "(A:1,B:1,C:1);", collapsedNodeIds: new Set(), rotatedNodeIds: new Set(), coloredRanges: [], labelStyles: [], cladeAnnotations: [] };
  const project = { ...base, trees: [unrooted, rooted] };
  const toml = projectToToml(project);
  assert.match(toml, /^u = '\[&U\] \(\(Alpha/m);
  assert.match(toml, /^r = '\[&R\] \(A:1/m);
  assert.doesNotMatch(toml, /^rooted =/m);
  for (const read of [readProjectToml(toml), readProjectNexus(projectToNexus(project))]) {
    assert.deepEqual(read.trees.map((tree) => tree.rooted), [false, true]);
    assert.equal(read.trees[1].newick, "(A:1,B:1,C:1);");
  }
});

test("legends are [[legends]] tables with name, show_name and a data table, without ids", () => {
  const base = readProjectToml(fixture("project.toml"));
  const entry = base.legends[0].entries[0];
  const legends = [
    { ...base.legends[0], title: "Same" },
    { ...base.legends[0], title: "Same", showTitle: false, entries: [entry, { ...entry, id: "x", label: "two\twords", shape: "star" }] }
  ];
  const text = projectToToml({ ...base, legends });
  assert.doesNotMatch(text, /\bid = /);
  assert.doesNotMatch(text, /entries/);
  assert.equal(text.match(/^\[\[legends\]\]$/gm).length, 2);
  assert.match(text, /^name = "Same"\nshow_name = false$/m);
  assert.match(text, /^sep = "\\t"\ndata = """\nlabel\tshape\tfill_color\tstroke_color\tstroke_width\none\tcircle\t#000000\t#4a554b\t1\ntwo words\tstar\t/m);
  const read = readProjectToml(text);
  assert.deepEqual(read.legends.map((legend) => [legend.title, legend.showTitle]), [["Same", true], ["Same", false]]);
  assert.deepEqual(read.legends[1].entries.map(({ id, ...rest }) => rest), [
    { label: "one", shape: "circle", fillColor: "#000000", strokeColor: "#4a554b", strokeWidth: 1 },
    { label: "two words", shape: "star", fillColor: "#000000", strokeColor: "#4a554b", strokeWidth: 1 }
  ]);
  assert.ok(read.legends[0].id && read.legends[0].entries[0].id);
});

test("a hidden legend is written as enabled = false and read back hidden; shown ones write nothing", () => {
  const base = readProjectToml(fixture("project.toml"));
  const legends = [{ ...base.legends[0], title: "Shown" }, { ...base.legends[0], title: "Hidden", enabled: false }];
  const text = projectToToml({ ...base, legends });
  assert.equal(text.match(/^enabled = false$/gm).length, 1);
  assert.match(text, /^name = "Hidden"\nshow_name = true\nenabled = false$/m);
  assert.doesNotMatch(text, /^enabled = true$/m);
  const read = readProjectToml(text);
  assert.deepEqual(read.legends.map((legend) => [legend.title, legend.enabled]), [["Shown", true], ["Hidden", false]]);
});

test("a legend without a background is written as show_background = false; the background is on by default", () => {
  const base = readProjectToml(fixture("project.toml"));
  const { showBackground, ...unset } = base.legends[0];
  assert.equal(showBackground, true);
  const text = projectToToml({ ...base, legends: [{ ...base.legends[0], showBackground: false }, unset] });
  assert.match(text, /^show_background = false\nbackground_color = "#ffffff"$/m);
  assert.deepEqual(readProjectToml(text).legends.map((legend) => legend.showBackground), [false, true]);
});

test("hand-written legends: show_name defaults to true, data columns in any order, empty cells take defaults", () => {
  const read = readProjectToml(`[trees]
t = '(A,B);'

[[legends]]
name = "Hand written"
sep = ","
data = """
Fill_Color,label
#ff0000,Red one
,Plain
"""
`);
  const [legend] = read.legends;
  assert.equal(legend.title, "Hand written");
  assert.equal(legend.showTitle, true);
  assert.deepEqual(legend.entries.map((entry) => [entry.label, entry.fillColor, entry.shape]), [
    ["Red one", "#ff0000", "square"],
    ["Plain", "#FFFFFF", "square"]
  ]);
});

test("a legend's line symbols are written and read back", () => {
  const base = readProjectToml(fixture("project.toml"));
  const entry = { ...base.legends[0].entries[0], shape: "line", strokeWidth: 3 };
  const text = projectToToml({ ...base, legends: [{ ...base.legends[0], entries: [entry, { ...entry, label: "two", shape: "dashed_line" }] }] });
  assert.match(text, /^one\tline\t#000000\t#4a554b\t3$/m);
  assert.deepEqual(readProjectToml(text).legends[0].entries.map((read) => [read.shape, read.strokeWidth]), [["line", 3], ["dashed_line", 3]]);
});

test("a legend data table needs a label column and known columns", () => {
  const project = (data) => `[trees]\nt = '(A,B);'\n\n[[legends]]\nname = "L"\nsep = ","\ndata = """\n${data}\n"""\n`;
  assert.throws(() => readProjectToml(project("shape\ncircle")), /label column/);
  assert.throws(() => readProjectToml(project("label,colour\na,red")), /unknown data column "colour"/);
});
