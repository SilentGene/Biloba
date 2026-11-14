import assert from "node:assert/strict";
import test from "node:test";
import { runTreeTask, TaskCancelledError } from "../src/workers/treeTaskClient.js";
import { rerootNewickByMethod } from "../src/rerooting.js";
import { pruneNewickWithTreemmer } from "../src/pruning.js";

const newick = "((A:0.1,B:0.2):0.3,(C:0.15,(D:0.05,E:0.07):0.2):0.1,(F:0.4,G:0.05):0.2);";

test("a reroot task gives the same tree as calling the function, with progress up to the end", async () => {
  const seen = [];
  const { promise } = runTreeTask("reroot", { newick, method: "mad" }, { onProgress: (p) => seen.push(p) });
  const result = await promise;
  assert.equal(result.newick, rerootNewickByMethod(newick, "mad").newick);
  assert.ok(seen.length > 0);
  assert.ok(seen.every((p, i) => p >= 0 && p < 1 && (i === 0 || p >= seen[i - 1])));
});

test("a prune task reports progress and keeps the asked number of tips", async () => {
  const seen = [];
  const { promise } = runTreeTask("prune", { newick, options: { targetTips: 4 } }, { onProgress: (p) => seen.push(p) });
  const result = await promise;
  // Treemmer drops a random tip of each closest pair, so only the counts are fixed.
  assert.equal(result.remainingTips, pruneNewickWithTreemmer(newick, { targetTips: 4 }).remainingTips);
  assert.equal(result.remainingTips, 4);
  assert.deepEqual(seen, [0, 1 / 3, 2 / 3]);
});

test("a cancelled task rejects with TaskCancelledError", async () => {
  const { promise, cancel } = runTreeTask("reroot", { newick, method: "minvar" });
  cancel();
  await assert.rejects(promise, TaskCancelledError);
});

test("errors from a task come back as errors", async () => {
  await assert.rejects(runTreeTask("reroot", { newick, method: "nope" }).promise, /Unknown rerooting method/);
});
