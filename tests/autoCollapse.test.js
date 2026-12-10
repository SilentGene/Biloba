import assert from "node:assert/strict";
import test from "node:test";
import { parseNewick } from "../src/io/newick.js";
import { cladeDepths, collapseByDepth, collapseToCount } from "../src/model/autoCollapse.js";

// Collapsed clades as sorted lists of their tip names.
function cladeTips(root, nodeIds) {
  const result = [];
  const visit = (node) => {
    if (nodeIds.has(node.id)) {
      const tips = [];
      const stack = [node];
      while (stack.length) {
        const next = stack.pop();
        if (!next.children.length) tips.push(next.name);
        stack.push(...next.children);
      }
      result.push(tips.sort().join(","));
      return;
    }
    node.children.forEach(visit);
  };
  visit(root);
  return result.sort();
}

const newick = "(((A:0.01,B:0.02):0.5,(C:0.01,D:0.01):0.05):1,(E:1,(F:0.1,G:0.2):0.3):1);";

test("clade depth is the longest path down to a tip", () => {
  const root = parseNewick(newick);
  const depths = cladeDepths(root);
  assert.equal(depths.tips, 7);
  assert.equal(depths.topological, false);
  assert.ok(Math.abs(depths.depth.get(root.id) - 2) < 1e-9);
});

test("collapse by depth keeps only the largest clades within the threshold", () => {
  const root = parseNewick(newick);
  const depths = cladeDepths(root);
  const small = collapseByDepth(depths, 0.05);
  assert.deepEqual(cladeTips(root, small.nodeIds), ["A,B", "C,D"]);
  assert.equal(small.shown, 5);
  const larger = collapseByDepth(depths, 0.6);
  assert.deepEqual(cladeTips(root, larger.nodeIds), ["A,B,C,D", "F,G"]);
  assert.equal(larger.shown, 3);
  assert.equal(collapseByDepth(depths, 0.001).nodeIds.size, 0);
});

test("the root is never collapsed", () => {
  const root = parseNewick(newick);
  const result = collapseByDepth(cladeDepths(root), 100);
  assert.equal(result.nodeIds.has(root.id), false);
  assert.equal(result.shown, 2);
});

test("collapse to a count picks the smallest depth that fits", () => {
  const root = parseNewick(newick);
  const depths = cladeDepths(root);
  const result = collapseToCount(depths, 5);
  assert.equal(result.shown, 5);
  assert.deepEqual(cladeTips(root, result.nodeIds), ["A,B", "C,D"]);
  assert.equal(collapseToCount(depths, 4).shown, 4);
  assert.equal(collapseToCount(depths, 7).nodeIds.size, 0);
  // Two clades under the root are the least that can be shown.
  assert.equal(collapseToCount(depths, 1).shown, 2);
});

test("trees without branch lengths count every branch as 1", () => {
  const root = parseNewick("((A,B),((C,D),E));");
  const depths = cladeDepths(root);
  assert.equal(depths.topological, true);
  assert.deepEqual(cladeTips(root, collapseByDepth(depths, 1).nodeIds), ["A,B", "C,D"]);
});

test("deep ladder trees do not overflow the stack", () => {
  // Built by hand: the Newick parser itself is recursive.
  let root = { id: "t0", name: "T0", length: 1, children: [] };
  for (let index = 1; index < 20000; index += 1) {
    root = { id: `n${index}`, name: "", length: 1, children: [root, { id: `t${index}`, name: `T${index}`, length: 1, children: [] }] };
  }
  const depths = cladeDepths(root);
  assert.equal(depths.tips, 20000);
  assert.ok(collapseToCount(depths, 100).shown <= 100);
});
