import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parse as parseToml } from "smol-toml";
import { parseNewick } from "../src/io/newick.js";
import { projectToNexus, projectToToml, readProjectNexus, readProjectToml } from "../src/io/projectFile.js";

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
  assert.deepEqual([...tree.collapsedNodeIds].map(clade), ["Delta,Epsilon"]);
  assert.deepEqual([...tree.rotatedNodeIds].map(clade), ["Alpha,Beta"]);
  assert.equal(tree.coloredRanges.length, 1);
  assert.equal(tree.coloredRanges[0].label, "Range one");
  assert.deepEqual(tree.coloredRanges[0].nodeIds.map(clade), ["Alpha,Beta", "Gamma"]);
  assert.equal(clade(tree.branchStyles[0].nodeId), "Delta,Epsilon,Gamma");
  assert.equal(tree.branchStyles[0].lineStyle, "dashed");
  assert.equal(clade(tree.labelStyles[0].nodeId), "Beta");
  assert.equal(tree.labelStyles[0].text, "Beta renamed");
  assert.equal(tree.labelStyles[0].bold, true);
  assert.equal(clade(tree.nodeStyles[0].nodeId), "Alpha,Beta,Delta,Epsilon,Gamma");
  assert.equal(clade(tree.cladeAnnotations[0].nodeId), "Delta,Epsilon");
  assert.equal(tree.cladeAnnotations[0].text, "DE clade");
  assert.equal(project.legends.length, 1);
  assert.equal(project.legends[0].entries[0].label, "one");
  assert.equal(project.notes, "First line\nSecond line");
  assert.equal(project.datasets.length, 1);
  assert.equal(project.datasets[0].name, "Abundance");
  assert.equal(project.datasets[0].type, "HEATMAP");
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
    '"Fixture tree" = "((((Epsilon:0.07,Delta:0.05)88:0.2,Gamma:0.15)70:0.1,(Beta:0.2,Alpha:0.1)95:0.3));"'
  );
  checkFixtureProject(readProjectToml(reordered));
});

test("a project keeps every tree with its own edits, and opens on the first tree", () => {
  const base = readProjectToml(fixture("project.toml"));
  const first = base.trees[0];
  const second = {
    ...first,
    name: "Second tree",
    newick: "((Gamma,Alpha),(Beta,(Delta,Epsilon)));",
    collapsedNodeIds: new Set(),
    rotatedNodeIds: new Set(),
    coloredRanges: [],
    branchStyles: [],
    nodeStyles: [],
    labelStyles: [],
    cladeAnnotations: []
  };
  const gammaAlpha = parseNewick(second.newick).children[0].id;
  second.collapsedNodeIds = new Set([gammaAlpha]);
  const project = readProjectToml(projectToToml({ ...base, trees: [first, second], activeTree: 1 }));
  assert.equal(project.trees.length, 2);
  assert.equal(project.activeTree, 0);
  assert.equal(project.trees[1].name, "Second tree");
  assert.deepEqual([...project.trees[1].collapsedNodeIds].map((id) => cladeOf(second.newick, id)), ["Alpha,Gamma"]);
  assert.deepEqual([...project.trees[0].collapsedNodeIds].map((id) => cladeOf(first.newick, id)), ["Delta,Epsilon"]);
  assert.equal(project.trees[1].branchStyles.length, 0);
  assert.equal(project.trees[0].branchStyles.length, 1);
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

test("nodes that no longer exist are skipped with a warning", () => {
  const written = projectToToml(readProjectToml(fixture("project.toml")));
  const project = readProjectToml(written.replace('collapsed = [ [ "Delta", "Epsilon" ] ]', 'collapsed = [ [ "Delta", "Omega" ] ]'));
  assert.equal(project.trees[0].collapsedNodeIds.size, 0);
  assert.equal(project.warnings.length, 1);
  assert.match(project.warnings[0], /1 saved node no longer match/);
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

test("only datasets are [[array of tables]] sections; trees are named keys of [trees]", () => {
  const base = readProjectToml(fixture("project.toml"));
  const second = { ...base.trees[0], name: "tree 2" };
  const text = projectToToml({ ...base, trees: [base.trees[0], second, { ...second }] });
  assert.doesNotMatch(text, /^\[\[(?!dataset\.)/m);
  assert.match(text, /^\[trees\]\n"Fixture tree" = '\(\(Alpha/m);
  assert.match(text, /^"tree 2 \(2\)" = '/m);
  assert.match(text, /^\[annotations\."tree 2"\]$/m);
  assert.match(text, /^\[legends\.Legend\]$/m);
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

test("the Newick text is written without backslash escapes and read back unchanged", () => {
  const base = readProjectToml(fixture("project.toml"));
  for (const newick of [
    "((Alpha:0.1,Beta:0.2)95:0.3,Gamma:0.15);",
    "(('Escherichia coli K-12':0.1,Beta:0.2)95:0.3,Gamma:0.15);",
    "((Alpha:0.1,Beta:0.2)95:0.3,\"Gamma\":0.15);",
    "((Alpha:0.1,Beta:0.2)95:0.3,\n(Gamma:0.15,Delta:0.1)88:0.2);"
  ]) {
    const text = projectToToml({ ...base, trees: [{ ...base.trees[0], newick }] });
    const at = text.indexOf("\"Fixture tree\" =");
    const written = text.slice(at, text.indexOf("\n\n", at));
    assert.doesNotMatch(written.split("\n").slice(0, 1)[0], /[\\]/);
    assert.equal(readProjectToml(text).trees[0].newick, newick);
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
  assert.deepEqual(project.datasets.map((dataset) => [dataset.name, dataset.enabled]), [["Abundance", true], ["Labels", false], ["Second heatmap", true]]);
  assert.deepEqual(project.datasets[2].rows.map((row) => row.values), [{ S3: 5 }]);
  const again = readProjectToml(projectToToml(project));
  assert.deepEqual(again.datasets.map((dataset) => [dataset.name, dataset.type, dataset.enabled]), [
    ["Abundance", "HEATMAP", true], ["Labels", "LEAF_LABEL", false], ["Second heatmap", "HEATMAP", true]
  ]);
});
