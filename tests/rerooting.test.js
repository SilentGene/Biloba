import assert from "node:assert/strict";
import test from "node:test";
import { readNewick } from "phylojs";
import { rerootNewickAtNodeId } from "../src/io/newick.js";
import { displaySupport, nodeName, parseNewickTree } from "../src/io/newickText.js";
import { rerootNewickByMethod } from "../src/rerooting.js";

const tree = "((A:1,B:1):1,(C:1,(D:1,E:6):1):1);";

function summary(newick) {
  const parsed = readNewick(newick);
  const tips = new Map();
  let total = 0;
  for (const node of parsed.nodeList) {
    if (node.parent) total += node.branchLength;
  }
  for (const leaf of parsed.leafList) {
    let distance = 0;
    for (let node = leaf; node.parent; node = node.parent) distance += node.branchLength;
    tips.set(leaf.label, distance);
  }
  return { tips, total };
}

function pairwise(newick) {
  const parsed = readNewick(newick);
  const leaves = parsed.leafList;
  const path = (leaf) => {
    const map = new Map();
    let distance = 0;
    for (let node = leaf; node; node = node.parent) {
      map.set(node, distance);
      distance += node.branchLength || 0;
    }
    return map;
  };
  const result = {};
  for (const a of leaves) for (const b of leaves) {
    if (a.label >= b.label) continue;
    const pa = path(a);
    let distance = 0;
    for (let node = b; node; node = node.parent) {
      if (pa.has(node)) { result[`${a.label}-${b.label}`] = +(pa.get(node) + distance).toFixed(9); break; }
      distance += node.branchLength || 0;
    }
  }
  return result;
}

for (const method of ["midpoint", "minvar", "mad"]) {
  test(`${method} rerooting keeps tips, total length, and tip-to-tip distances`, () => {
    const { newick, result } = rerootNewickByMethod(tree, method);
    const before = summary(tree);
    const after = summary(newick);
    assert.deepEqual([...after.tips.keys()].sort(), ["A", "B", "C", "D", "E"]);
    assert.ok(Math.abs(after.total - before.total) < 1e-9);
    assert.deepEqual(pairwise(newick), pairwise(tree));
    assert.equal(result.method, method);
  });
}

test("midpoint places the root halfway along the longest tip-to-tip path", () => {
  const { newick, result } = rerootNewickByMethod(tree, "midpoint");
  const { tips } = summary(newick);
  assert.equal(result.score, 10);
  assert.ok(Math.abs(tips.get("E") - 5) < 1e-9);
  assert.ok(Math.abs(tips.get("A") - 5) < 1e-9);
});

test("MinVAR and MAD root positions stay where they are today", () => {
  const minvar = rerootNewickByMethod(tree, "minvar").result;
  assert.ok(Math.abs(minvar.prop - 0.7291666666666666) < 1e-9);
  assert.ok(Math.abs(minvar.score - 1.35) < 1e-9);
  const mad = rerootNewickByMethod(tree, "mad").result;
  assert.ok(Math.abs(mad.prop - 0.6958039304954853) < 1e-9);
  assert.ok(Math.abs(mad.score - 0.37744788304962823) < 1e-9);
});

test("rerooting rejects trees it cannot handle", () => {
  assert.throws(() => rerootNewickByMethod("(A:1,B:1);", "midpoint"), /at least 3 leaves/);
  assert.throws(() => rerootNewickByMethod("(A,B,C);", "midpoint"), /branch lengths/);
  assert.throws(() => rerootNewickByMethod(tree, "nope"), /Unknown rerooting method/);
});

test("fast MinVAR and MAD choose the same root as the simple reference version", async () => {
  const { rerootNewickByMethod: reference } = await import("./support/rerootingReference.js");
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const randomTree = (tips, multifurcate, zeros) => {
    const nodes = Array.from({ length: tips }, (_, i) => `T${i}`);
    while (nodes.length > 1) {
      const take = multifurcate && nodes.length > 3 && random() < 0.3 ? 3 : 2;
      const picked = [];
      for (let k = 0; k < take; k += 1) picked.push(nodes.splice(Math.floor(random() * nodes.length), 1)[0]);
      const length = () => (zeros && random() < 0.15 ? 0 : +(random() * 0.5 + 0.001).toFixed(4));
      nodes.push(`(${picked.map((name) => `${name}:${length()}`).join(",")})`);
    }
    return `${nodes[0]};`;
  };
  for (let index = 0; index < 60; index += 1) {
    const newick = randomTree(4 + Math.floor(random() * 30), index % 3 === 0, index % 4 === 0);
    for (const method of ["minvar", "mad"]) {
      const expected = reference(newick, method);
      const actual = rerootNewickByMethod(newick, method);
      assert.equal(actual.result.edgeBaseNodeId, expected.result.edgeBaseNodeId, `${method} on ${newick}`);
      assert.ok(Math.abs(actual.result.prop - expected.result.prop) < 1e-9, `${method} on ${newick}`);
      assert.ok(Math.abs(actual.result.score - expected.result.score) < 1e-9, `${method} on ${newick}`);
    }
  }
});

// Every branch with a support value, as "tips on the side without A" -> value.
function supportBySplit(newick) {
  const { root } = parseNewickTree(newick);
  const tipsOf = (node) => (node.children.length ? node.children.flatMap(tipsOf) : [node.label]);
  const all = tipsOf(root).sort();
  const splits = {};
  const visit = (node) => {
    const support = displaySupport(node);
    if (support !== undefined) {
      const below = tipsOf(node).sort();
      const side = below.includes("A") ? all.filter((tip) => !below.includes(tip)) : below;
      const key = side.join("");
      assert.ok(splits[key] === undefined || splits[key] === support, `${key} has two values`);
      splits[key] = support;
    }
    node.children.forEach(visit);
  };
  visit(root);
  return splits;
}

const supportTree = "(A:1,B:1,((C:1,D:1)11:1,((E:1,F:1)33:1,(G:1,H:1)44:1)22:1)55:1);";

test("rerooting at any node keeps every support value on its branch", () => {
  const variants = [
    supportTree,
    // A root with two children: the value of its branch on both sides, or on one.
    "((A:1,B:1)55:1,((C:1,D:1)11:1,((E:1,F:1)33:1,(G:1,H:1)44:1)22:1)55:1);",
    "((A:1,B:1):1,((C:1,D:1)11:1,((E:1,F:1)33:1,(G:1,H:1)44:1)22:1)55:1);",
    "((A:1,B:1)55:1,((C:1,D:1)11:1,((E:1,F:1)33:1,(G:1,H:1)44:1)22:1):1);",
    supportTree.replace(/\)(\d\d)/g, ")[&posterior=0.$1]")
  ];
  for (const source of variants) {
    const expected = supportBySplit(source);
    assert.equal(Object.keys(expected).length, 5);
    for (const node of parseNewickTree(source).nodeList) {
      if (!node.parent) continue;
      assert.deepEqual(supportBySplit(rerootNewickAtNodeId(source, `n-${node.id}`)), expected);
    }
  }
});

test("midpoint, MinVAR and MAD keep every support value on its branch", () => {
  const source = supportTree.replace("E:1", "E:9");
  for (const method of ["midpoint", "minvar", "mad"]) {
    assert.deepEqual(supportBySplit(rerootNewickByMethod(source, method).newick), supportBySplit(source));
  }
});

test("rerooting moves support values but not the names of nodes", () => {
  const source = "(A:1,B:1,((C:1,D:1)x[&support=11]:1,((E:1,F:1)y[&support=33]:1,(G:1,H:1)44:1)z[&support=22]:1)w[&support=55]:1);";
  const target = parseNewickTree(source).nodeList.find((node) => node.label === "y");
  const next = rerootNewickAtNodeId(source, `n-${target.id}`);
  assert.deepEqual(supportBySplit(next), supportBySplit(source));
  assert.deepEqual(parseNewickTree(next).nodeList.map(nodeName).filter((name) => /^[w-z]$/.test(name)).sort(), ["w", "x", "y", "z"]);
});
