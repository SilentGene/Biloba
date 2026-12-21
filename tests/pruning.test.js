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
