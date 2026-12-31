import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createAutomationSession, memoryEditorStore } from "../src/automation/session.js";
import { rerootNewickByMethod } from "../src/rerooting.js";
import { AutomationError } from "../src/automation/targets.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { datasetEffects } from "../src/datasets/effects.js";
import { nodeIdsFromRefs } from "../src/state/nodeSets.js";
import { automationTools } from "../src/automation/tools.js";
import { commands } from "../src/automation/commands.js";

const newick = "((A:1,B:2)90:1,(C:1,(D:1,E:1)80:0.5)70:1);";

// A session whose files live in a Map instead of on disk.
function memorySession(files = {}) {
  const disk = new Map(Object.entries(files));
  const session = createAutomationSession({
    host: {
      readText: async (path) => {
        if (!disk.has(path)) throw new Error(`No file ${path}`);
        return disk.get(path);
      },
      writeText: async (path, content) => {
        disk.set(path, content);
        return path;
      }
    }
  });
  return { session, disk };
}

async function withTree(text = newick) {
  const { session, disk } = memorySession();
  await session.run("new_tree", { newick: text, name: "t" });
  return { session, disk };
}

function activeTree(session) {
  const tab = session.present.treeTabs.find((item) => item.id === session.present.activeTreeId);
  return { tab, tree: cachedNewickTree(tab.newick) };
}

function nodeIdByTips(tree, tips) {
  let found = null;
  (function walk(node) {
    const names = [];
    (function leaves(item) {
      if (!item.children.length) names.push(item.name);
      item.children.forEach(leaves);
    })(node);
    if (names.sort().join(",") === [...tips].sort().join(",")) found = found || node.id;
    node.children.forEach(walk);
  })(tree);
  return found;
}

test("every command has a tool, and every tool a command or session handler", () => {
  const toolNames = new Set(automationTools.map((tool) => tool.name));
  for (const name of Object.keys(commands)) assert.ok(toolNames.has(name), `${name} has no tool`);
  for (const name of toolNames) assert.ok(name in commands || ["undo", "redo", "run_commands"].includes(name), `${name} has no command`);
  for (const tool of automationTools) {
    assert.equal(tool.inputSchema.type, "object", tool.name);
    assert.ok(tool.description.length > 20, tool.name);
  }
});

test("targets name nodes by tip, clade pair, clade name and pattern", async () => {
  const { session } = await withTree();
  const found = await session.run("find_nodes", { query: "CONTAINS==D" });
  assert.deepEqual(found.nodes.map((node) => node.ref), ["D"]);
  const outline = await session.run("get_tree", { format: "outline" });
  assert.match(outline.outline, /ref=D\|E support=80/);
  await session.run("set_clade_name", { node: ["D", "E"], name: "DE" });
  const byName = await session.run("find_nodes", { query: "DE", kind: "internal" });
  assert.equal(byName.nodes[0].ref, "D|E");
  assert.equal(byName.nodes[0].clade_name, "DE");
  const supported = await session.run("find_nodes", { support_min: 85 });
  assert.deepEqual(supported.nodes.map((node) => node.ref), ["A|B"]);
  await assert.rejects(session.run("collapse", { nodes: ["Q"] }), (error) => error instanceof AutomationError && /No node "Q"/.test(error.message));
  await assert.rejects(session.run("set_clade_name", { node: "CONTAINS==A", name: "x" }), /pattern/);
});

test("style_nodes writes the Manual datasets, matched to the tree as the app does", async () => {
  const { session } = await withTree();
  const result = await session.run("style_nodes", {
    targets: ["D|E"], scope: "clade",
    label: { color: "red", bold: true },
    symbol: { shape: "star", fill: "#ff0000", size: 5 },
    branch: { color: "#00ff00", width: 2, line_style: "dashed" }
  });
  assert.equal(result.changed, true);
  const names = session.present.datasets.map((dataset) => dataset.name).sort();
  assert.deepEqual(names, ["Manual branch styles", "Manual leaf labels", "Manual node symbols"]);
  const { tree } = activeTree(session);
  const effects = datasetEffects({ datasets: session.present.datasets, tree, settings: session.present.settings });
  const de = nodeIdByTips(tree, ["D", "E"]);
  assert.equal(effects.branchStyles.find((style) => style.nodeId === de)?.color, "#00ff00");
  assert.equal(effects.nodeStyles.find((style) => style.nodeId === de)?.shape, "star");
  // The clade's leaf label row styles both of its tips.
  assert.equal(effects.labelStyles.filter((style) => style.bold).length, 2);

  // A partial patch keeps the other values; null removes one.
  await session.run("style_nodes", { targets: ["D|E"], scope: "clade", branch: { width: null } });
  const branchRow = session.present.datasets.find((dataset) => dataset.name === "Manual branch styles").rows[0];
  assert.equal(branchRow.color, "#00ff00");
  assert.equal(branchRow.width, undefined);

  // Removing the label row.
  await session.run("style_nodes", { targets: ["D|E"], scope: "clade", label: null });
  assert.equal(session.present.datasets.find((dataset) => dataset.name === "Manual leaf labels").rows.length, 0);

  // Tip labels: new text, by pattern.
  await session.run("style_nodes", { targets: ["A"], label: { text: "Alpha", italic: true } });
  const after = datasetEffects({ datasets: session.present.datasets, tree, settings: session.present.settings });
  const alpha = after.labelStyles.find((style) => style.hasTextOverride);
  assert.equal(alpha.text, "Alpha");
  assert.equal(alpha.italic, true);
  await assert.rejects(session.run("style_nodes", { targets: ["A|B"], label: { bold: true } }), /scope "clade"/);
});

test("collapse, rotate and clade names follow rerooting; undo goes back one step", async () => {
  const { session } = await withTree();
  await session.run("set_clade_name", { node: "D|E", name: "DE", color: "#0000ff" });
  await session.run("collapse", { nodes: ["DE"] });
  await session.run("rotate", { nodes: ["A|B"] });
  await session.run("reroot", { at: "C" });
  const { tab, tree } = activeTree(session);
  assert.equal(tab.rooted, true);
  assert.ok(nodeIdsFromRefs(tree, session.present.collapsedNodes).has(nodeIdByTips(tree, ["D", "E"])));
  assert.ok(tab.cladeAnnotations.some((item) => item.text === "DE" && item.nodeId === nodeIdByTips(tree, ["D", "E"])));
  const before = session.present.treeTabs[0].newick;
  await session.run("undo");
  assert.notEqual(session.present.treeTabs[0].newick, before);
  assert.equal(session.present.treeTabs[0].newick, newick.replace(/;$/, ";"));
  await session.run("redo");
  assert.equal(session.present.treeTabs[0].newick, before);
});

test("rerooting asks before rewriting dataset rows that name nodes by id", async () => {
  const { session } = await withTree();
  const { tree } = activeTree(session);
  const de = nodeIdByTips(tree, ["D", "E"]);
  await session.run("add_dataset", { toml: `[[dataset.branch]]\nname = "By id"\nsep = "\\t"\ndata = """\nid\tcolor\n${de}\t#ff0000\n"""\n` });
  const newickBefore = session.present.treeTabs[0].newick;
  await assert.rejects(session.run("reroot", { at: "C", dataset_ids: "abort" }), /By id/);
  assert.equal(session.present.treeTabs[0].newick, newickBefore);
  const result = await session.run("reroot", { at: "C" });
  assert.equal(result.datasets_rewritten[0].name, "By id");
  const after = activeTree(session).tree;
  assert.equal(session.present.datasets[0].rows[0].id, nodeIdByTips(after, ["D", "E"]));
});

test("open_clade opens a clade as a new file with the datasets and leaves the original", async () => {
  const session = createAutomationSession();
  await session.run("new_tree", { newick: "((A:1,B:1)90:1,(C:1,(D:1,E:1)80:1)70:1);", name: "Whole" });
  await session.run("style_nodes", { targets: ["D"], label: { color: "red" } });
  const original = session.present;
  const opened = await session.run("open_clade", { node: "C|E" });
  assert.equal(opened.clade.tips, 3);
  assert.equal(opened.trees[0].id, session.present.activeTreeId);
  assert.deepEqual((await session.run("get_tree", { format: "tips" })).items.sort(), ["C", "D", "E"]);
  assert.equal((await session.run("get_session")).datasets[0].unmatched_rows, 0);
  await session.run("select_tree", { tree: "Whole" });
  assert.equal(session.present.treeTabs[0], original.treeTabs[0]);
  assert.equal(session.present.datasets, original.datasets);
  await assert.rejects(session.run("open_clade", { node: "A" }), /at least 2 tips/);
});

test("prune removes a clade or reduces with Treemmer", async () => {
  const { session } = await withTree();
  const removed = await session.run("prune", { at: "D|E" });
  assert.equal(removed.tips, 3);
  const { session: other } = await withTree("((A:1,B:1.1):1,((C:1,D:1.2):1,(E:1,F:1.3):1):1,(G:1,H:1.4):1);");
  const reduced = await other.run("prune", { treemmer: { tips: 4 } });
  assert.equal(reduced.remaining_tips, 4);
  await assert.rejects(other.run("prune", { treemmer: { tips: 10 } }), /smaller/);
});

test("datasets: add from TOML, edit rows and settings, hide, move, remove", async () => {
  const { session } = await withTree();
  const added = await session.run("add_dataset", { toml: `[[dataset.heatmap]]\nname = "Abundance"\nsep = "\\t"\ndata = """\nid\ts1\ts2\nA\t1\t2\nB\t3\t4\nZ\t5\t6\n"""\n` });
  assert.equal(added.added[0].type, "heatmap");
  assert.deepEqual(added.added[0].unmatched_ids, ["Z"]);
  const id = added.added[0].id;

  const edited = await session.run("update_dataset", {
    dataset: "Abundance",
    set_rows: [{ id: "C", s1: 7, s2: 8 }, { id: "A", s2: 9 }],
    remove_rows: ["Z"],
    settings: { show_values: true }
  });
  assert.deepEqual(edited.changes, { settings: ["show_values"], rows_added: 1, rows_replaced: 1, rows_removed: 1 });
  const dataset = session.present.datasets.find((item) => item.id === id);
  assert.deepEqual(dataset.rows.map((row) => [row.id, row.values.s1, row.values.s2]), [["A", 1, 9], ["B", 3, 4], ["C", 7, 8]]);
  assert.equal(dataset.config.general.show_values ?? dataset.config.value?.show_values, true);
  await assert.rejects(session.run("update_dataset", { dataset: id, set_rows: [{ id: "A", s9: 1 }] }), /s9/);

  const text = (await session.run("get_dataset", { dataset: id })).toml;
  assert.match(text, /C\t7\t8/);

  await session.run("add_dataset", { toml: fs.readFileSync(new URL("../examples/datasets/biloba_node.toml", import.meta.url), "utf8") });
  await session.run("update_dataset", { dataset: id, shown: false, position: 2 });
  assert.equal(session.present.datasets[1].id, id);
  assert.equal(session.present.datasets[1].enabled, false);
  await session.run("remove_dataset", { dataset: id });
  assert.equal(session.present.datasets.some((item) => item.id === id), false);
  await assert.rejects(session.run("add_dataset", { toml: "a = 1" }), /not a Biloba dataset/);
});

test("set_rows replaces a leaf's whole gene cluster", async () => {
  const { session } = await withTree();
  const toml = `[[dataset.gene_order]]\nname = "Genes"\nsep = "\\t"\ndata = """\nid\tgene\tstart\tend\tstrand\nA\tx\t1\t9\tforward\n# B next\nB\tx\t1\t9\tforward\nA\ty\t11\t19\treverse\nC\tx\t1\t9\tforward\n"""\n`;
  await session.run("add_dataset", { toml });
  const gene = (id, name, start) => ({ id, gene: name, start, end: start + 5, strand: "forward" });
  const result = await session.run("update_dataset", {
    dataset: "Genes", set_rows: [gene("A", "p", 1), gene("D", "s", 1), gene("A", "q", 11), gene("A", "r", 21)], remove_rows: ["C"]
  });
  assert.deepEqual(session.present.datasets[0].rows.map((row) => `${row.id}:${row.gene}`), ["A:p", "A:q", "A:r", "B:x", "D:s"]);
  assert.deepEqual([result.changes.rows_replaced, result.changes.rows_added, result.changes.rows_removed], [2, 1, 1]);
  await assert.rejects(session.run("update_dataset", { dataset: "Genes", set_rows: [{ gene: "p" }] }), /needs an id/);
});

test("style rules, legends, view settings and tip label replacement", async () => {
  const { session } = await withTree();
  const rules = await session.run("set_style_rules", { rules: [{ match: "CONTAINS==D", font_color: "#ff0000", node_shape: "star" }, { match: "A", font_style: "Bold" }] });
  assert.deepEqual(rules.rules.map((rule) => rule.matching_tips), [1, 1]);
  const back = await session.run("get_style_rules");
  assert.deepEqual(back.rules.map((rule) => rule.match), ["CONTAINS==D", "A", "CONTAINS==D"].slice(0, back.rules.length));

  const legend = await session.run("add_legend", { title: "Groups", entries: [{ label: "One", color: "blue", shape: "circle" }] });
  assert.equal(legend.legend.entries[0].color, "#1f77b4");
  const line = await session.run("update_legend", { legend: "Groups", entries: [{ label: "One", color: "blue", shape: "line", stroke_width: 3 }] });
  assert.equal(line.legend.entries[0].shape, "line");
  await session.run("update_legend", { legend: "Groups", title: "Clades", x: 300, show_background: false });
  assert.equal(session.present.legends[0].title, "Clades");
  assert.equal(session.present.legends[0].x, 300);
  assert.equal(session.present.legends[0].showBackground, false);

  await session.run("set_view_settings", { settings: { layout: "radial", labelSize: 9, showScale: false } });
  assert.equal(session.present.settings.layout, "radial");
  await assert.rejects(session.run("set_view_settings", { settings: { layout: "round" } }), /layout must be one of/);
  await assert.rejects(session.run("set_view_settings", { settings: { nope: 1 } }), /Unknown view setting/);

  await session.run("set_notes", { text: "Sampled in 2024." });
  await session.run("set_notes", { text: "Second line.", append: true, show: true });
  assert.equal(session.present.notes, "Sampled in 2024.\nSecond line.");
  assert.equal(session.present.settings.showNotes, true);
  assert.equal((await session.run("get_session")).notes, "Sampled in 2024.\nSecond line.");
  await session.run("undo");
  assert.equal(session.present.notes, "Sampled in 2024.");
  assert.equal(session.present.settings.showNotes, false);
  await session.run("set_notes", { text: "" });
  assert.equal(session.present.notes, "");
  await assert.rejects(session.run("set_notes", {}), /text must be a string/);

  const replaced = await session.run("replace_tip_labels", { find: "^([A-C])$", replace: "Tip $1", regex: true });
  assert.equal(replaced.replaced, 3);
  assert.deepEqual(replaced.examples[0], { from: "A", to: "Tip A" });
});

test("run_commands is one undo step and changes nothing when a step fails", async () => {
  const { session } = await withTree();
  const before = session.present;
  await assert.rejects(session.run("run_commands", { steps: [
    { command: "collapse", args: { nodes: ["D|E"] } },
    { command: "collapse", args: { nodes: ["missing"] } }
  ] }), /steps\[1\]/);
  assert.equal(session.present, before);
  const result = await session.run("run_commands", { steps: [
    { command: "collapse", args: { nodes: ["D|E"] } },
    { command: "add_colored_range", args: { node: "A|B", color: "#00ff00" } },
    { command: "set_view_settings", args: { settings: { layout: "radial" } } }
  ] });
  assert.equal(result.changed, true);
  assert.equal(result.steps.length, 3);
  await session.run("undo");
  assert.deepEqual(session.present.collapsedNodes, []);
  assert.equal(session.present.datasets.length, 0);
  assert.equal(session.present.settings.layout, "rectangular");
  await assert.rejects(session.run("run_commands", { steps: [{ command: "save", args: {} }] }), /cannot run inside/);
});

test("save and open: a project keeps trees, datasets and edits; Newick keeps the tree", async () => {
  const { session, disk } = await withTree();
  await session.run("set_clade_name", { node: "D|E", name: "DE" });
  await session.run("collapse", { nodes: ["DE"] });
  await session.run("style_nodes", { targets: ["A"], label: { text: "Alpha" } });
  await session.run("set_view_settings", { settings: { layout: "radial" } });
  await assert.rejects(session.run("save", {}), /Give path/);
  await assert.rejects(session.run("save", { path: "C:/out/p.txt", as: "project" }), /\.toml/);
  const saved = await session.run("save", { path: "C:/out/p.toml" });
  assert.equal(saved.as, "project");
  assert.equal(session.present.treeTabs[0].isDirty, false);
  await session.run("save", { path: "C:/out/t.nwk", as: "newick" });
  assert.match(disk.get("C:/out/t.nwk"), /Alpha/);
  assert.match(disk.get("C:/out/t.nwk"), /DE/);

  const { session: reopened } = memorySession(Object.fromEntries(disk));
  const opened = await reopened.run("open_file", { path: "C:/out/p.toml" });
  assert.equal(opened.opened, "project");
  assert.equal(reopened.present.settings.layout, "radial");
  assert.equal(reopened.present.collapsedNodes.length, 1);
  assert.ok(reopened.present.datasets.some((dataset) => dataset.name === "Manual leaf labels"));
  const info = await reopened.run("get_session");
  assert.equal(info.files.length, 1);
  assert.equal(info.files[0].format, "toml");

  // A dataset file opened while a tree is open adds its datasets.
  disk.set("C:/d/node.toml", fs.readFileSync(new URL("../examples/datasets/biloba_node.toml", import.meta.url), "utf8"));
  const { session: third } = memorySession(Object.fromEntries(disk));
  await third.run("open_file", { path: "C:/out/t.nwk" });
  const datasetOpened = await third.run("open_file", { path: "C:/d/node.toml" });
  assert.equal(datasetOpened.added[0].type, "node");
});

test("several open files keep their own edits and undo history", async () => {
  const { session } = await withTree();
  await session.run("collapse", { nodes: ["D|E"] });
  await session.run("new_tree", { newick: "((X:1,Y:1):1,Z:1);", name: "second" });
  assert.deepEqual(session.present.collapsedNodes, []);
  assert.equal((await session.run("get_session")).undo.can_undo, false);
  await session.run("select_tree", { tree: "t" });
  assert.equal(session.present.collapsedNodes.length, 1);
  await session.run("undo");
  assert.deepEqual(session.present.collapsedNodes, []);
});

test("time trees: time_tree summary, node ages, geological time scale, grid style", async () => {
  const { session } = await withTree("((A:10,B:10)[&height_95%_HPD={9,12}]:20,C:30)[&height_95%_HPD={28,35}];");
  const summary = (await session.run("get_session")).time_tree;
  assert.equal(summary.shown_as_time_tree, true);
  assert.equal(summary.recognised_by, "intervals");
  assert.equal(summary.root_age, 30);
  assert.equal(summary.node_bar_interval, "height_95%_HPD");
  assert.deepEqual(summary.shown_age_range, [0, 35]);
  assert.match(summary.geological_time_scale, /Ma/);

  const found = await session.run("find_nodes", { kind: "internal" });
  const clade = found.nodes.find((node) => node.tips === 2);
  assert.equal(clade.age, 10);
  assert.deepEqual(clade.age_interval, [9, 12]);
  const outline = (await session.run("get_tree", { format: "outline" })).outline;
  assert.match(outline, /age=30 age_interval=28-35/);

  await assert.rejects(session.run("add_geological_timescale", {}), /timeUnit/);
  await session.run("set_view_settings", { settings: { timeUnit: "Ma", showTimeAxis: false } });
  assert.match((await session.run("get_session")).time_tree.geological_time_scale, /^available/);
  await assert.rejects(session.run("add_geological_timescale", { ranks: ["century"] }), /rank/);
  const added = await session.run("add_geological_timescale", { ranks: ["era"] });
  assert.equal(added.added[0].type, "timescale");
  assert.equal(session.present.settings.showTimeAxis, true);
  assert.match(session.present.datasets.at(-1).sourceContent, /Cenozoic/);

  await session.run("set_view_settings", { settings: { timeGridStyle: "bands" } });
  await assert.rejects(session.run("set_view_settings", { settings: { timeGridStyle: "wavy" } }), /timeGridStyle/);

  const plain = await withTree();
  const notTimed = (await plain.session.run("get_session")).time_tree;
  assert.equal(notTimed.shown_as_time_tree, false);
  assert.equal(notTimed.root_age, undefined);
  assert.equal((await plain.session.run("find_nodes", { query: "A" })).nodes[0].age, undefined);
});

test("a slow command does not overwrite what the user did meanwhile", async () => {
  let meanwhile = () => {};
  const store = memoryEditorStore();
  const session = createAutomationSession({
    store,
    context: {
      runTreeTask: async (_task, { newick: text }) => {
        meanwhile();
        return { newick: rerootNewickByMethod(text, "midpoint").newick };
      }
    }
  });
  await session.run("new_tree", { newick, name: "user" });
  const userTree = session.present.activeTreeId;
  await session.run("new_tree", { newick: "((X:1,Y:1):1,Z:5);", name: "ai" });
  const aiTree = session.present.activeTreeId;
  const newicks = () => session.present.treeTabs.map((tab) => tab.newick);
  const before = newicks();
  const reroot = { command: "reroot", args: { method: "midpoint" } };

  meanwhile = () => store.dispatch({ type: "navigate", update: (present) => ({ ...present, activeTreeId: userTree }) });
  await assert.rejects(session.run("reroot", reroot.args), /try again/);
  assert.deepEqual(newicks(), before);

  store.dispatch({ type: "navigate", update: (present) => ({ ...present, activeTreeId: aiTree }) });
  meanwhile = () => store.dispatch({ type: "set", update: (present) => ({ ...present, notes: "typed" }) });
  await assert.rejects(session.run("run_commands", { steps: [reroot] }), /try again/);
  assert.equal(session.present.notes, "typed");
  assert.deepEqual(newicks(), before);

  // Notes and view settings do not stand in the way of a single command.
  meanwhile = () => store.dispatch({ type: "set", update: (present) => ({ ...present, notes: "more" }) });
  await session.run("reroot", reroot.args);
  assert.equal(session.present.notes, "more");
  assert.notEqual(newicks()[1], before[1]);
});

test("saving over a Nexus file keeps its other blocks", async () => {
  const { session, disk } = memorySession({ "/t.nex": "#NEXUS\nbegin data;\nmatrix A AC B GT;\nend;\nbegin trees;\ntree t = [&R] (A:1,B:1);\nend;\n" });
  await session.run("open_file", { path: "/t.nex" });
  await session.run("save", {});
  assert.match(disk.get("/t.nex"), /matrix A AC B GT;/);
  assert.equal(disk.get("/t.nex").match(/begin trees/g).length, 1);
});
