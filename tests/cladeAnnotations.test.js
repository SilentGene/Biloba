import assert from "node:assert/strict";
import test from "node:test";
import { writeNewick } from "phylojs";
import { readAnnotatedNewick, writeNodeAnnotations, annotationsFromNewick, normalizeCladeAnnotations, applyCladeAnnotations, remapCladeAnnotations, cladeKeyForNode } from "../src/cladeAnnotations.js";

test("Newick descriptions round trip punctuation, Unicode, brackets and multiple lines", () => {
  const tree = readAnnotatedNewick("((A:0.1,B:0.2)95:0.3,C:0.4);");
  const text = '产甲烷古菌, x=y; [group] "quoted" \\ path\nSecond line';
  tree.root.children[0].annotation = { support: "95", CladeName: text };
  const exported = writeNewick(tree, writeNodeAnnotations);
  assert.match(exported, /\[&support=95,CladeName="/);
  const restored = readAnnotatedNewick(exported);
  assert.equal(restored.root.children[0].annotation.CladeName, text);
  assert.equal(restored.root.children[0].annotation.support, "95");
  assert.equal(restored.root.children[0].label, "95");
  assert.equal(restored.root.children[0].branchLength, 0.3);
});

test("imports quoted CladeName without splitting commas or equals", () => {
  const items = annotationsFromNewick('((A,B)95[&CladeName="Methanogens, x=y",height=2],C);');
  assert.equal(items.length, 1);
  assert.equal(items[0].text, "Methanogens, x=y");
  assert.equal(items[0].fontSize, 14);
  assert.equal(items[0].cladeKey, '["A","B"]');
});

test("legacy node_text imports are exported with the CladeName keyword", () => {
  const tree = readAnnotatedNewick('((A,B)[&node_text="Old clade, x=y"],C);');
  assert.equal(tree.root.children[0].annotation.CladeName, "Old clade, x=y");
  const exported = writeNewick(tree, writeNodeAnnotations);
  assert.match(exported, /\[&CladeName="Old clade, x=y"\]/);
  assert.doesNotMatch(exported, /node_text/);
});

test("clearing description removes source annotation and preserves other metadata", () => {
  const tree = readAnnotatedNewick('((A,B)95[&CladeName="old",height=2],C);');
  applyCladeAnnotations(tree, []);
  const exported = writeNewick(tree, writeNodeAnnotations);
  assert.doesNotMatch(exported, /CladeName/);
  assert.match(exported, /height=2/);
});

test("saved style and relative offsets survive normalization", () => {
  const item = { nodeId: "n-2", cladeKey: '["A","B"]', text: "clade", fontSize: 23, color: "#123456", bold: true, italic: true, offsetX: 32, offsetY: -17 };
  assert.deepEqual(normalizeCladeAnnotations(JSON.parse(JSON.stringify([item]))), [item]);
  assert.deepEqual(normalizeCladeAnnotations([{ text: " " }]), []);
});

test("clade annotations follow members through reordered Newick and unbind after pruning", () => {
  const before = '((A,B)[&CladeName="AB"],C);';
  const items = annotationsFromNewick(before);
  const reordered = "(C,(B,A));";
  const remapped = remapCladeAnnotations(items, before, reordered);
  assert.notEqual(remapped[0].nodeId, items[0].nodeId);
  const tree = applyCladeAnnotations(readAnnotatedNewick(reordered), remapped);
  assert.equal(tree.root.children[1].annotation.CladeName, "AB");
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
  const tree = applyCladeAnnotations(readAnnotatedNewick('((A,B)95[&CladeName="old"],C);'), saved);
  assert.doesNotMatch(writeNewick(tree, writeNodeAnnotations), /CladeName/);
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
