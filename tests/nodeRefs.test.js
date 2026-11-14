import test from "node:test";
import assert from "node:assert/strict";
import { parseNewick } from "../src/io/newick.js";
import { createNodeRefs } from "../src/io/nodeRefs.js";

function allNodes(root) {
  const nodes = [];
  (function walk(node) {
    nodes.push(node);
    node.children.forEach(walk);
  })(root);
  return nodes;
}

function tipSet(root, id) {
  const node = allNodes(root).find((item) => item.id === id);
  const names = [];
  (function walk(item) {
    if (!item.children.length) names.push(item.name);
    item.children.forEach(walk);
  })(node);
  return names.sort().join(",");
}

test("every node of a tree with unique tip names is named by tips and found again", () => {
  const root = parseNewick("((A:1,B:1)90:1,(C:1,(D:1,E:1)80:1)70:1);");
  const refs = createNodeRefs(root);
  for (const node of allNodes(root)) {
    const ref = refs.toRef(node.id);
    assert.ok(Array.isArray(ref), `node ${node.id} should be named by tips`);
    assert.equal(ref.length, node.children.length ? 2 : 1);
    assert.equal(refs.fromRef(ref), node.id);
  }
});

test("references find the same clades in the same tree written in another order", () => {
  const before = parseNewick("((A,B),(C,(D,E)));");
  const after = parseNewick("(((E,D),C),(B,A));");
  const beforeRefs = createNodeRefs(before);
  const afterRefs = createNodeRefs(after);
  for (const node of allNodes(before)) {
    const moved = afterRefs.fromRef(beforeRefs.toRef(node.id));
    assert.ok(moved, `clade ${tipSet(before, node.id)} should be found`);
    assert.equal(tipSet(after, moved), tipSet(before, node.id));
  }
});

test("nodes that tips cannot name keep their internal id", () => {
  // Two tips called A, and a node with a single child.
  const root = parseNewick("((A,A),((C,D)));");
  const refs = createNodeRefs(root);
  const ids = allNodes(root).map((node) => node.id);
  for (const id of ids) assert.equal(refs.fromRef(refs.toRef(id)), id);
  const repeated = allNodes(root).filter((node) => node.name === "A");
  repeated.forEach((node) => assert.equal(refs.toRef(node.id), node.id));
  const single = allNodes(root).find((node) => node.children.length === 1);
  assert.equal(refs.toRef(single.id), single.id);
});

test("references that do not fit the tree resolve to nothing", () => {
  const refs = createNodeRefs(parseNewick("((A,B),C);"));
  assert.equal(refs.fromRef(["Z"]), null);
  assert.equal(refs.fromRef(["A", "Z"]), null);
  assert.equal(refs.fromRef("n-999"), null);
  assert.equal(refs.fromRef(42), null);
});

test("dataset rows name nodes as tip, first|last, or the internal id", () => {
  const root = parseNewick("((A,B),(C|x,D));");
  const refs = createNodeRefs(root);
  const ab = allNodes(root).find((node) => tipSet(root, node.id) === "A,B");
  assert.equal(refs.toDatasetToken(ab.id), "A|B");
  const pipe = allNodes(root).find((node) => tipSet(root, node.id) === "C|x,D");
  assert.equal(refs.toDatasetToken(pipe.id), pipe.id);
});
