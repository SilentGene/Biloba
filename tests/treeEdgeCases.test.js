import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree, convertTreeFileToTabs, duplicateTipNames, inferNewickRooted, parseNewick } from "../src/io/newick.js";
import { parseNewickTree } from "../src/io/newickText.js";
import { writeMultiTreeNexus, writeNewickWithRooting } from "../src/io/treeWriters.js";
import { buildTreeIndexes, collectLeaves } from "../src/model/tree.js";
import { resolveDatasetNodeTargets } from "../src/datasets/matching.js";
import { createDatasetRowLookup } from "../src/render/scene/datasetRows.js";
import { assignPolar, assignUnrooted } from "../src/layout/radial.js";
import { assignRectangular } from "../src/slantedLayout.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { pruneNewickWithTreemmer } from "../src/pruning.js";
import { readNewick } from "phylojs";

// ---- tips with the same name ----------------------------------------------------------------

test("duplicate tip names are listed with their counts", () => {
  assert.deepEqual(duplicateTipNames("((A:1,B:1):1,(A:1,(B:1,B:1,C:1):1):1);"), [{ name: "A", count: 2 }, { name: "B", count: 3 }]);
  assert.deepEqual(duplicateTipNames("((A,B),(C,D));"), []);
  assert.deepEqual(duplicateTipNames("((,),(C,D));"), [], "unnamed tips are not duplicates");
});

test("a dataset row naming a repeated tip matches only one of them; patterns match all", () => {
  const tree = cachedNewickTree("((A:1,B:1):1,(A:1,C:1):1);");
  const indexes = buildTreeIndexes(tree);
  const tips = collectLeaves(tree);
  const [first, second] = tips.filter((tip) => tip.name === "A");
  assert.deepEqual(resolveDatasetNodeTargets({ id: "A" }, indexes, tips), [second]);
  assert.deepEqual(resolveDatasetNodeTargets({ id: "EQUALS==A" }, indexes, tips), [first, second]);
  // A node id still names exactly one of them.
  assert.deepEqual(resolveDatasetNodeTargets({ id: first.id }, indexes, tips), [first]);
});

test("dataset ids are tried as node id, then pattern, then tip name, then tip pair", () => {
  const tree = cachedNewickTree("((A:1,B:1):1,(C:1,D:1):1);");
  const indexes = buildTreeIndexes(tree);
  const tips = collectLeaves(tree);
  const names = (row) => resolveDatasetNodeTargets(row, indexes, tips).map((node) => node.name || node.id);
  assert.deepEqual(names({ id: "STARTS_WITH==C" }), ["C"]);
  assert.deepEqual(names({ id: "A|B" }), [indexes.parentById.get(tips[0].id).id]);
  assert.deepEqual(names({ id: "A|missing" }), []);
  assert.deepEqual(names({ id: "D" }), ["D"]);
  assert.deepEqual(names({ id: "nothing" }), []);
});

// ---- rooted or not ---------------------------------------------------------------------------

test("[&R] / [&U] win over the root's number of children", () => {
  assert.equal(inferNewickRooted("((A,B),(C,D));"), true);
  assert.equal(inferNewickRooted("(A,B,(C,D));"), false);
  assert.equal(inferNewickRooted("[&U] ((A,B),(C,D));"), false);
  assert.equal(inferNewickRooted("[&r] (A,B,(C,D));"), true);
});

test("Newick files are written with [&R] / [&U] only when reading back would guess wrong", () => {
  const bifurcating = parseNewickTree("((A:1,B:1):1,(C:1,D:1):1);");
  const trifurcating = parseNewickTree("(A:1,B:1,(C:1,D:1):1);");
  assert.equal(writeNewickWithRooting(bifurcating, true), "((A:1,B:1):1,(C:1,D:1):1);");
  assert.equal(writeNewickWithRooting(bifurcating, false), "[&U] ((A:1,B:1):1,(C:1,D:1):1);");
  assert.equal(writeNewickWithRooting(trifurcating, false), "(A:1,B:1,(C:1,D:1):1);");
  assert.equal(writeNewickWithRooting(trifurcating, true), "[&R] (A:1,B:1,(C:1,D:1):1);");
  for (const [tree, rooted] of [[bifurcating, true], [bifurcating, false], [trifurcating, true], [trifurcating, false]]) {
    assert.equal(inferNewickRooted(writeNewickWithRooting(tree, rooted)), rooted);
  }
});

test("Nexus files keep each tree's rooting through saving and opening", () => {
  const nexus = writeMultiTreeNexus([
    { name: "rooted", phyloTree: parseNewickTree("((A:1,B:1):1,(C:1,D:1):1);"), rooted: true },
    { name: "unrooted", phyloTree: parseNewickTree("((A:1,B:1):1,(C:1,D:1):1);"), rooted: false }
  ]);
  const tabs = convertTreeFileToTabs({ name: "t.nex", path: "/t.nex", content: nexus }, "nexus");
  assert.deepEqual(tabs.map(({ name, rooted }) => ({ name, rooted })), [
    { name: "rooted", rooted: true },
    { name: "unrooted", rooted: false }
  ]);
});

// ---- unusual branch lengths ------------------------------------------------------------------

const layouts = {
  rectangular: (tree) => assignRectangular(tree, false),
  slanted: (tree) => assignRectangular(tree, true),
  circular: (tree) => assignPolar(tree, createDefaultSettings()),
  unrooted: (tree) => assignUnrooted(tree)
};
const edgeTrees = {
  negative: "((A:1,B:-0.5):0.2,(C:0.3,D:0.4):-0.1);",
  missing: "((A,B),(C:1,D));",
  zero: "((A:0,B:0):0,(C:0,D:0):0);",
  polytomy: "(A:1,B:1,C:1,(D:1,E:1,F:1,G:1):1);"
};

for (const [treeName, newick] of Object.entries(edgeTrees)) {
  test(`${treeName} branch lengths give finite positions in every layout`, () => {
    const tree = parseNewick(newick);
    const nodeCount = buildTreeIndexes(tree).nodeById.size;
    for (const [layoutName, layout] of Object.entries(layouts)) {
      const { positions } = layout(tree);
      assert.equal(positions.size, nodeCount, `${layoutName}: every node has a position`);
      for (const [id, position] of positions) {
        for (const [key, value] of Object.entries(position)) {
          if (typeof value === "number") assert.ok(Number.isFinite(value), `${layoutName} ${id}.${key} = ${value}`);
        }
        // Negative lengths are drawn as (almost) zero, so no node sits behind its parent.
        assert.ok(position.distance >= 0, `${layoutName} ${id} distance ${position.distance}`);
      }
    }
  });
}

test("a negative branch is drawn as a zero-length one", () => {
  const tree = parseNewick(edgeTrees.negative);
  const { positions } = assignRectangular(tree, false);
  const byName = (name) => positions.get(collectLeaves(tree).find((tip) => tip.name === name).id);
  assert.ok(Math.abs(byName("B").distance - 0.2) < 1e-5);
  assert.ok(Math.abs(byName("C").distance - 0.3) < 1e-5);
});

// ---- Treemmer seed ---------------------------------------------------------------------------

const tipsOf = (newick) => readNewick(newick).leafList.map((leaf) => leaf.label).sort();
const pruneTree = "((A:1,B:1):1,(C:1,D:1):1,((E:1,F:1):1,(G:1,H:1):1):1);";

test("Treemmer with a seed gives the same tips every run", () => {
  const first = tipsOf(pruneNewickWithTreemmer(pruneTree, { targetTips: 4, seed: 7 }).newick);
  for (let run = 0; run < 10; run += 1) {
    assert.deepEqual(tipsOf(pruneNewickWithTreemmer(pruneTree, { targetTips: 4, seed: 7 }).newick), first);
  }
  const seen = new Set();
  for (let seed = 0; seed < 20; seed += 1) seen.add(tipsOf(pruneNewickWithTreemmer(pruneTree, { targetTips: 4, seed }).newick).join(","));
  assert.ok(seen.size > 1, "different seeds can give different tips");
});

test("Treemmer without a seed uses Math.random; a seed must be an integer", (t) => {
  t.mock.method(Math, "random", () => 0.1);
  const a = tipsOf(pruneNewickWithTreemmer(pruneTree, { targetTips: 4, seed: null }).newick);
  assert.equal(Math.random.mock.callCount() > 0, true);
  assert.equal(a.length, 4);
  assert.throws(() => pruneNewickWithTreemmer(pruneTree, { targetTips: 4, seed: 1.5 }), /integer/);
});

test("a leaf name with | in it is matched whole", () => {
  const tree = cachedNewickTree("((sp|P69905|HBA:1,gi|4:1):1,(C:1,D:1):1);");
  const indexes = buildTreeIndexes(tree);
  const tips = collectLeaves(tree);
  for (const id of ["sp|P69905|HBA", "gi|4"]) {
    assert.deepEqual(resolveDatasetNodeTargets({ id }, indexes, tips).map((node) => node.name), [id]);
    const rows = createDatasetRowLookup({ tree }).coloredStripEntries({ rows: [{ id }] });
    assert.deepEqual(rows.map((entry) => entry.leaves.map((leaf) => leaf.name)), [[id]]);
  }
});
