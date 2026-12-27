import assert from "node:assert/strict";
import test from "node:test";
import { readNewick } from "phylojs";
import { newickLabel, nodeName, nodeSupport, parseNewickTree, writeNewickTree } from "../src/io/newickText.js";

const roundTrip = (text) => writeNewickTree(parseNewickTree(text));

test("node ids are numbered as phylojs numbers them", () => {
  const text = "((A:1,(B:2,C:3)x:1)y,((D,E),F)95,G)root;";
  const ids = (tree) => tree.root.applyPreOrder((node) => [node.id, node.label ?? ""]);
  assert.deepEqual(ids(parseNewickTree(text)), ids(readNewick(text)));
});

test("support values without internal names are written as labels", () => {
  assert.equal(roundTrip("((A:1,B:2)95:0.5,C:1);"), "((A:1,B:2)95:0.5,C:1);");
  assert.equal(roundTrip("((A,B)76.5/88:0.1,C);"), "((A,B)76.5/88:0.1,C);");
  assert.equal(roundTrip("((A,B):0.05[100],C);"), "((A,B)100:0.05,C);");
  assert.equal(roundTrip("((A,B)[&support=90]:0.1,C);"), "((A,B)90:0.1,C);");
});

test("with internal names, support values become attributes (readable by other tree viewers)", () => {
  assert.equal(
    roundTrip("(A:0.1,(B:0.1,C:0.1)INT1:0.1[90])INT2:0.3[98];"),
    "(A:0.1,(B:0.1,C:0.1)INT1[&support=90]:0.1)INT2[&support=98]:0.3;"
  );
  // One named node switches the whole tree: the other support values move too.
  assert.equal(roundTrip("((A,B)95,(C,D)CD);"), "((A,B)[&support=95],(C,D)CD);");
});

test("labels are quoted only when needed", () => {
  assert.equal(newickLabel("Homo_sapiens"), "Homo_sapiens");
  assert.equal(newickLabel("a b"), "'a b'");
  assert.equal(newickLabel("it's"), "'it''s'");
  assert.equal(newickLabel("x#2"), "'x#2'");
  assert.equal(roundTrip("((A,B)'a,b':0.5,'x)y');"), "((A,B)'a,b':0.5,'x)y');");
  assert.equal(parseNewickTree("((A,B)'it''s',C);").root.children[0].label, "it's");
  assert.equal(parseNewickTree('((A,B)"n 1",C);').root.children[0].label, "n 1");
  assert.equal(parseNewickTree("((A,B)Clade one:1,C);").root.children[0].label, "Clade one");
});

test("a # in a leaf name is part of it; network and branch marks are kept as written", () => {
  const leafNames = (text) => parseNewickTree(text).root.children.map((node) => node.label);
  assert.deepEqual(leafNames("(clone#3,clone#4,A#H1,Human #1);"), ["clone#3", "clone#4", "A", "Human"]);
  // PAML's branch marks and extended Newick.
  for (const text of ["((A #1,B)#1,C)n#2;", "((A,B)x#H1:1,(C#H1:2,'d e' #2));", "((A,#LGT2)90,B#R3);"]) {
    assert.equal(roundTrip(text), text);
  }
  const again = parseNewickTree(roundTrip("(clone#3,clone#4);"));
  assert.deepEqual(again.root.children.map((node) => node.label), ["clone#3", "clone#4"]);
});

test("attributes from several comments are merged and quoted values kept whole", () => {
  const node = parseNewickTree('((A,B)n1[&prob=1.0,note="a, b]",r={1,2}]:0.5[&length_mean=0.4],C);').root.children[0];
  assert.deepEqual(node.annotation, { prob: "1.0", note: "a, b]", r: ["1", "2"], length_mean: "0.4" });
  assert.equal(node.branchLength, 0.5);
  assert.equal(writeNewickTree(parseNewickTree("((A,B)n1[&note=\"a, b]\"],C);")), "((A,B)n1[&note=\"a, b]\"],C);");
});

test("NHX name= names a node and B= is its support", () => {
  const node = parseNewickTree("((C:0.2,D:0.3):0.4[&&NHX:conf=0.01:name=NODE1:B=90],E);").root.children[0];
  assert.equal(nodeName(node), "NODE1");
  assert.equal(nodeSupport(node), "90");
  assert.deepEqual(node.annotation, { conf: "0.01", support: "90" });
});

test("a leading rooting comment is skipped and malformed text is refused", () => {
  assert.equal(roundTrip("[&R] ((A,B),C);"), "((A,B),C);");
  assert.throws(() => parseNewickTree("(A,B));"), /Unmatched/);
  assert.throws(() => parseNewickTree("((A,B),C;"), /Unclosed/);
  assert.throws(() => parseNewickTree("((A,'B),C);"), /quoted/);
});

test("deep ladder trees are written without overflowing the stack", () => {
  let text = "A";
  for (let index = 0; index < 20000; index += 1) text = `(${text},T${index})`;
  const written = writeNewickTree(parseNewickTree(`${text};`));
  assert.equal(written, `${text};`);
});

test("BEAST posterior and MrBayes prob are shown as support but saved as they were", async () => {
  const { parseNewick } = await import("../src/io/newick.js");
  const { collectNodeLabelRange } = await import("../src/model/tree.js");
  const beast = "((A:1,B:1)[&posterior=0.98,height=1]:1,C:2)[&posterior=1.0,height=2];";
  const tree = parseNewick(beast);
  const range = collectNodeLabelRange(tree, "bootstrap");
  assert.deepEqual(range.values, [0.98, 1]);
  assert.equal(writeNewickTree(parseNewickTree(beast)), beast);
  const mrbayes = "((A:1,B:1)[&prob=0.75,prob(percent)=\"75\"]:1,C:2)[&prob=1.000000e+00];";
  assert.deepEqual(collectNodeLabelRange(parseNewick(mrbayes), "bootstrap").values, [0.75, 1]);
  // An explicit support value wins over the posterior.
  assert.deepEqual(collectNodeLabelRange(parseNewick("((A:1,B:1)90[&posterior=0.5]:1,C:2)100;"), "bootstrap").values, [90, 100]);
});
