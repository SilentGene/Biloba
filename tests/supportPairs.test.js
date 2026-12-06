import test from "node:test";
import assert from "node:assert/strict";
import { cachedNewickTree } from "../src/io/newick.js";
import {
  collectNodeLabelRange,
  isNumericNodeLabel,
  nodeLabelNumericValue,
  parseSupportPair,
  supportLabelText
} from "../src/model/tree.js";

// IQ-TREE writes two support values per node as "SH-aLRT/UFBoot".
const iqtree = "((A:0.1,B:0.2)76.5/88:0.01,(C:0.1,D:0.2)0/27:0.02,(E:0.1,F:0.1)95:0.03)100/100;";

test("a/b support labels split into SH-aLRT and Bootstrap", () => {
  assert.deepEqual(parseSupportPair("76.5/88"), { shAlrt: "76.5", bootstrap: "88" });
  assert.deepEqual(parseSupportPair(" 1e2 / .5 "), { shAlrt: "1e2", bootstrap: ".5" });
  assert.equal(parseSupportPair("76.5"), null);
  assert.equal(parseSupportPair("clade/1"), null);
  assert.equal(parseSupportPair("1/2/3"), null);
  assert.equal(isNumericNodeLabel("76.5/88"), true);
});

test("each source reads its part of an IQ-TREE label", () => {
  const node = { name: "76.5/88", length: 0.01 };
  assert.equal(supportLabelText(node, "sh-alrt"), "76.5");
  assert.equal(supportLabelText(node, "bootstrap"), "88");
  assert.equal(supportLabelText(node, "original"), "76.5/88");
  assert.equal(nodeLabelNumericValue(node, "sh-alrt"), 76.5);
  assert.equal(nodeLabelNumericValue(node, "bootstrap"), 88);

  const single = { name: "95", length: 0 };
  assert.equal(supportLabelText(single, "bootstrap"), "95");
  assert.equal(supportLabelText(single, "sh-alrt"), "");
  assert.equal(nodeLabelNumericValue(single, "bootstrap"), 95);
  assert.equal(nodeLabelNumericValue(single, "sh-alrt"), null);
});

test("label ranges are collected per source", () => {
  const tree = cachedNewickTree(iqtree);
  assert.deepEqual(collectNodeLabelRange(tree, "sh-alrt").values, [0, 76.5, 100]);
  assert.deepEqual(collectNodeLabelRange(tree, "bootstrap").values, [27, 88, 95, 100]);
  assert.deepEqual(collectNodeLabelRange(cachedNewickTree("((A,B)90,C);"), "sh-alrt").values, []);
});

test("support values in square brackets after the branch length are read as support", async () => {
  const { parseNewick } = await import("../src/io/newick.js");
  const tree = parseNewick("((A:1,B:1):0.5[100],(C:1,D:1):0.25[76.5/88]);");
  assert.deepEqual(tree.children.map((child) => child.support), ["100", "76.5/88"]);
  assert.deepEqual(tree.children.map((child) => child.name), ["", ""]);
  assert.deepEqual(tree.children.map((child) => child.length), [0.5, 0.25]);
});
