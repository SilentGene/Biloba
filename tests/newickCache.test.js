import assert from "node:assert/strict";
import test from "node:test";
import { cachedNewickTree, countNewickLeaves, countNewickNodes, newickSummary, parseNewick } from "../src/io/newick.js";
import { cloneTreeForView, collectNodeLabelRange, collectTree } from "../src/model/tree.js";
import { createNodeMatcher } from "../src/model/nodeMatching.js";
import { createNodeRefs } from "../src/io/nodeRefs.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";

const newick = "((Alpha:0.1,Beta:0.2)95:0.3,(Gamma:0.15,(Delta:0.05,Epsilon:0.07)88:0.2)70:0.1);";

function deepFreeze(node) {
  Object.freeze(node.annotation);
  node.children.forEach(deepFreeze);
  Object.freeze(node.children);
  return Object.freeze(node);
}

test("the same Newick text gives the same parsed tree", () => {
  const tree = cachedNewickTree(newick);
  assert.equal(cachedNewickTree(newick), tree);
  assert.deepEqual(tree, parseNewick(newick));
  assert.notEqual(cachedNewickTree(`${newick} `), tree);
});

test("parse errors are thrown every time, not cached", () => {
  assert.throws(() => cachedNewickTree("A,B);"));
  assert.throws(() => cachedNewickTree("A,B);"));
  assert.deepEqual(newickSummary("A,B);"), { leaves: 0, nodes: 0 });
  assert.equal(countNewickLeaves("A,B);"), null);
});

test("counts come from the cached tree", () => {
  assert.deepEqual(newickSummary(newick), { leaves: 5, nodes: 9 });
  assert.equal(countNewickNodes(newick), 9);
  assert.equal(countNewickLeaves(newick), 5);
});

test("nothing that reads a cached tree changes it", () => {
  const text = "((A:1,B:2)90:1,(C:1,(D:1,E:1)80:1):1,F:3);";
  const tree = deepFreeze(cachedNewickTree(text));
  const edits = { collapsedNodeIds: new Set([tree.children[1].id]), rotatedNodeIds: new Set([tree.children[0].id]) };
  cloneTreeForView(tree, "sorted", edits);
  cloneTreeForView(tree, "none", edits);
  collectTree(tree);
  collectNodeLabelRange(tree, "bootstrap");
  createNodeRefs(tree).toRef(tree.children[0].id);
  createNodeMatcher(tree, cachedNewickTree("(F:3,(A:1,B:2)90:1,(C:1,(D:1,E:1)80:1):1);"))(tree.children[0].id);
  const project = {
    trees: [{
      name: "t", source: "t.nwk", rooted: true, newick: text,
      collapsedNodeIds: [...edits.collapsedNodeIds], rotatedNodeIds: [...edits.rotatedNodeIds],
      coloredRanges: [], branchStyles: [], labelStyles: [], nodeStyles: [], cladeAnnotations: []
    }],
    activeTree: 0, settings: {}, datasets: [], legends: [], notes: ""
  };
  readProjectToml(projectToToml(project));
  assert.equal(cachedNewickTree(text), tree);
});
