import assert from "node:assert/strict";
import test from "node:test";
import { readNewick } from "phylojs";
import { createNodeMatcher } from "../src/model/nodeMatching.js";
import { rerootNewickByMethod } from "../src/rerooting.js";
import { pruneNewickWithTreemmer } from "../src/pruning.js";

// Same shape Biloba uses for drawing: { id: "n-<phylojs id>", name, children }.
function tree(newick) {
  const normalize = (node) => ({ id: `n-${node.id}`, name: node.label || "", children: node.children.map(normalize) });
  return normalize(readNewick(newick).root);
}

function find(root, predicate) {
  if (predicate(root)) return root;
  for (const child of root.children) {
    const found = find(child, predicate);
    if (found) return found;
  }
  return null;
}

const tips = (node) => (node.children.length ? node.children.flatMap(tips) : [node.name]).sort().join(",");
const tip = (root, name) => find(root, (node) => !node.children.length && node.name === name);
const clade = (root, names) => find(root, (node) => tips(node) === names);

const original = "((A:1,B:1):1,(C:1,(D:1,E:6):1):1);";

test("after a reroot, tips and surviving clades map to the same tips and clades", () => {
  const before = tree(original);
  const after = tree(rerootNewickByMethod(original, "midpoint").newick);
  const match = createNodeMatcher(before, after);
  for (const name of ["A", "B", "C", "D", "E"]) {
    assert.equal(match(tip(before, name).id), tip(after, name).id, name);
  }
  assert.equal(match(clade(before, "A,B").id), clade(after, "A,B").id);
  // The tip numbers really do change, which is why matching is needed.
  assert.notEqual(tip(before, "A").id, tip(after, "A").id);
});

test("a clade that no longer exists after a reroot does not match", () => {
  const before = tree(original);
  const after = tree(rerootNewickByMethod(original, "midpoint").newick);
  const match = createNodeMatcher(before, after);
  assert.equal(match(clade(before, "C,D,E").id), null);
});

test("after a prune, remaining tips match and removed tips do not", (t) => {
  t.mock.method(Math, "random", () => 0.1);
  const before = tree(original);
  const after = tree(pruneNewickWithTreemmer(original, { targetTips: 3 }).newick);
  const match = createNodeMatcher(before, after);
  const kept = after.children.flatMap(tips).join(",").split(",");
  for (const name of ["A", "B", "C", "D", "E"]) {
    if (kept.includes(name)) assert.equal(match(tip(before, name).id), tip(after, name).id, name);
    else assert.equal(match(tip(before, name).id), null, name);
  }
});

test("repeated or missing tip names never match", () => {
  const before = tree("((A,A),(B,));");
  const after = tree("((A,A),(B,));");
  const match = createNodeMatcher(before, after);
  assert.equal(match(before.children[0].children[0].id), null);
  assert.equal(match(before.children[0].id), null);
  assert.equal(match(tip(before, "B").id), tip(after, "B").id);
});

test("matching stays fast on a large tree", () => {
  // A balanced tree with 20,000 tips (deep chains would exceed the call stack elsewhere first).
  const build = (from, to) => (to - from === 1 ? `T${from}` : `(${build(from, Math.floor((from + to) / 2))},${build(Math.floor((from + to) / 2), to)})`);
  const newick = `${build(0, 20000)};`;
  const before = tree(newick);
  const after = tree(newick);
  const started = performance.now();
  const match = createNodeMatcher(before, after);
  assert.equal(match(before.id), after.id);
  assert.equal(match(tip(before, "T12345").id), tip(after, "T12345").id);
  assert.ok(performance.now() - started < 1000);
});
