import assert from "node:assert/strict";
import test from "node:test";
import { readNewick } from "phylojs";
import { pruneNewickWithTreemmer } from "../src/pruning.js";

const tips = (newick) => readNewick(newick).leafList.map((leaf) => leaf.label).sort();

// Treemmer drops one tip of the closest pair at random, so pin Math.random per case.
function withRandom(t, value) {
  t.mock.method(Math, "random", () => value);
}

test("pruning to a tip count always leaves exactly that many tips", () => {
  for (let run = 0; run < 20; run += 1) {
    const result = pruneNewickWithTreemmer("((A:1,B:1.1):1,(C:1,(D:1,E:6):1):1);", { targetTips: 3 });
    assert.equal(result.originalTips, 5);
    assert.equal(result.remainingTips, 3);
    assert.equal(result.prunedTips, 2);
  }
});

test("pruning to a tip count gives today's result for each random choice", (t) => {
  withRandom(t, 0.1);
  assert.deepEqual(tips(pruneNewickWithTreemmer("((A:1,B:1.1):1,(C:1,(D:1,E:6):1):1);", { targetTips: 3 }).newick), ["B", "C", "E"]);
  withRandom(t, 0.9);
  assert.deepEqual(tips(pruneNewickWithTreemmer("((A:1,B:1.1):1,(C:1,(D:1,E:6):1):1);", { targetTips: 3 }).newick), ["A", "C", "D"]);
});

test("pruning by relative tree length keeps the tree length at or above the target", (t) => {
  for (const [random, expected] of [[0.1, ["B", "D", "E"]], [0.9, ["A", "C", "E"]]]) {
    withRandom(t, random);
    const result = pruneNewickWithTreemmer("((A:0.1,B:0.1):1,(C:0.1,D:0.1):1,E:5);", { targetRelativeTreeLength: 0.9 });
    assert.deepEqual(tips(result.newick), expected);
    assert.ok(result.relativeTreeLength >= 0.9);
  }
});

test("asking for at least as many tips as the tree has changes nothing", () => {
  const result = pruneNewickWithTreemmer("((A:1,B:1):1,C:1);", { targetTips: 5 });
  assert.equal(result.prunedTips, 0);
  assert.deepEqual(tips(result.newick), ["A", "B", "C"]);
});

test("pruning rejects invalid requests", () => {
  assert.throws(() => pruneNewickWithTreemmer("(A:1,B:1);", { targetTips: 2 }), /at least 3 leaves/);
  assert.throws(() => pruneNewickWithTreemmer("((A:1,B:1):1,C:1,D:1);", { targetTips: 2 }), /keeps at least 3 leaves/);
  assert.throws(() => pruneNewickWithTreemmer("((A:1,B:1):1,C:1,D:1);", { targetTips: 3.5 }), /integer/);
  assert.throws(() => pruneNewickWithTreemmer("((A:1,B:1):1,C:1,D:1);", { targetRelativeTreeLength: 1 }), /between 0 and 1/);
  assert.throws(() => pruneNewickWithTreemmer("((A:1,B:1):1,C:1,D:1);"), /Choose a Treemmer pruning target/);
});

test("fast pruning gives the same tree as the simple reference version", async () => {
  const { pruneNewickWithTreemmer: reference } = await import("./support/pruningReference.js");
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Unrounded branch lengths: no equal distances, which the two versions may order differently.
  const randomTree = (tipCount, mostChildren) => {
    const nodes = Array.from({ length: tipCount }, (_, i) => `T${i}`);
    while (nodes.length > 1) {
      const take = Math.min(nodes.length, random() < 0.3 ? mostChildren : 2);
      const picked = [];
      for (let k = 0; k < take; k += 1) picked.push(nodes.splice(Math.floor(random() * nodes.length), 1)[0]);
      nodes.push(`(${picked.map((name) => `${name}:${random() * 0.5 + 0.001}`).join(",")})`);
    }
    return nodes[0];
  };
  for (let index = 0; index < 90; index += 1) {
    const tipCount = 6 + Math.floor(random() * 60);
    const inner = randomTree(tipCount, [2, 3, 12][index % 3]);
    // Every tenth tree has a root with one child, which can be merged away.
    const newick = index % 10 === 0 ? `(${inner}:1);` : `${inner};`;
    for (const target of [
      { targetTips: 3 + Math.floor(random() * (tipCount - 3)) },
      { targetRelativeTreeLength: 0.05 + random() * 0.9 }
    ]) {
      const options = { ...target, seed: index };
      const expected = reference(newick, options);
      const actual = pruneNewickWithTreemmer(newick, options);
      assert.deepEqual(actual, expected, `${JSON.stringify(options)} on ${newick}`);
    }
  }
});

test("pruning a star tree drops tips with the shortest branches", () => {
  const newick = `(${Array.from({ length: 200 }, (_, i) => `T${i}:${i + 1}`).join(",")});`;
  const { newick: pruned } = pruneNewickWithTreemmer(newick, { targetTips: 100, seed: 1 });
  const kept = new Set(tips(pruned));
  assert.equal(kept.size, 100);
  for (let i = 102; i < 200; i += 1) assert.ok(kept.has(`T${i}`));
});
