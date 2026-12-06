import assert from "node:assert/strict";
import test from "node:test";
import { annotationsFromNewick, normalizeCladeAnnotations, applyCladeAnnotations, remapCladeAnnotations, cladeKeyForNode, newickWithCladeNames } from "../src/cladeAnnotations.js";
import { parseNewickTree, writeNewickTree } from "../src/io/newickText.js";

test("clade names are the names of internal nodes, not their support values", () => {
  const items = annotationsFromNewick("((A,B)'Methanogens, x=y':0.1,(C,D)95,(E,F)INT3[&support=80]);");
  assert.deepEqual(items.map((item) => item.text), ["Methanogens, x=y", "INT3"]);
  assert.equal(items[0].fontSize, 14);
  assert.equal(items[0].cladeKey, '["A","B"]');
});

test("names with punctuation, Unicode and quotes round trip beside support values", () => {
  const text = "产甲烷古菌, x=y; [group] \"quoted\" it's";
  const items = [{ nodeId: "n-2", text }];
  const exported = newickWithCladeNames("((A:0.1,B:0.2)95:0.3,C:0.4);", items);
  assert.ok(exported.includes("'[&support=95]:0.3"), exported);
  const restored = parseNewickTree(exported).root.children[0];
  assert.equal(restored.label, text);
  assert.equal(restored.annotation.support, "95");
  assert.equal(restored.branchLength, 0.3);
});

test("clearing a name keeps the support value and other attributes", () => {
  const tree = applyCladeAnnotations(parseNewickTree("((A,B)old[&support=95,height=2],C);"), []);
  assert.equal(writeNewickTree(tree), "((A,B)95[&height=2],C);");
});

test("saved style and relative offsets survive normalization", () => {
  const item = { nodeId: "n-2", cladeKey: '["A","B"]', text: "clade", fontSize: 23, color: "#123456", bold: true, italic: true, offsetX: 32, offsetY: -17 };
  assert.deepEqual(normalizeCladeAnnotations(JSON.parse(JSON.stringify([item]))), [item]);
  assert.deepEqual(normalizeCladeAnnotations([{ text: " " }]), []);
});

test("clade annotations follow members through reordered Newick and unbind after pruning", () => {
  const before = "((A,B)AB,C);";
  const items = annotationsFromNewick(before);
  const reordered = "(C,(B,A));";
  const remapped = remapCladeAnnotations(items, before, reordered);
  assert.notEqual(remapped[0].nodeId, items[0].nodeId);
  const tree = applyCladeAnnotations(parseNewickTree(reordered), remapped);
  assert.equal(tree.root.children[1].label, "AB");
  const unmatched = remapCladeAnnotations(items, before, "(A,C);");
  assert.equal(unmatched[0].nodeId, null);
  assert.equal(unmatched[0].text, "AB");
});

test("triangle colors and border width persist without a clade name", () => {
  const item = { nodeId: "n-2", cladeKey: '["A","B"]', text: "", triangleBorderColor: "#123456", triangleBorderWidth: 0, triangleFillColor: "#abcdef" };
  const saved = normalizeCladeAnnotations(JSON.parse(JSON.stringify([item])));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].triangleBorderColor, item.triangleBorderColor);
  assert.equal(saved[0].triangleBorderWidth, 0);
  assert.equal(saved[0].triangleFillColor, item.triangleFillColor);
  assert.equal(newickWithCladeNames("((A,B)old[&support=95],C);", saved), "((A,B)95,C);");
  const remapped = remapCladeAnnotations(saved, "((A,B)95,C);", "(C,(B,A)95);");
  assert.equal(remapped[0].triangleFillColor, item.triangleFillColor);
  assert.equal(remapped[0].cladeKey, item.cladeKey);
});

test("triangle styles reject invalid colors and clamp border width", () => {
  const [item] = normalizeCladeAnnotations([{ text: "clade", triangleBorderColor: "invalid", triangleFillColor: "invalid", triangleBorderWidth: -2 }]);
  assert.equal(item.triangleBorderWidth, 0);
  assert.equal(item.triangleBorderColor, undefined);
  assert.equal(item.triangleFillColor, undefined);
});

test("editing an ancestor uses the hidden tips inside collapsed descendants", () => {
  const node = { id: "n-4", children: [
    { id: "n-2", name: "95", children: [], collapsed: true, collapsedSnapshot: {
      id: "n-2", children: [{ id: "n-0", name: "A", children: [] }, { id: "n-1", name: "B", children: [] }]
    } },
    { id: "n-3", name: "C", children: [] }
  ] };
  assert.equal(cladeKeyForNode(node), '["A","B","C"]');
});
