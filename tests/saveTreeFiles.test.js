import test from "node:test";
import assert from "node:assert/strict";
import { rememberBrowserFile } from "../src/io/browserFiles.js";
import { convertTreeFileToTabs } from "../src/io/newick.js";
import { readNexusTrees } from "../src/io/nexusTrees.js";
import { treeWithSaveableEdits, writeMultiTreeNexus, writeTreeDocument } from "../src/io/treeWriters.js";
import { mayHoldOtherData } from "../src/state/unsavedParts.js";
import { DOMParser } from "./support/xmlDom.js";

globalThis.DOMParser ??= DOMParser;

const trees = [{ name: "new", phyloTree: treeWithSaveableEdits("((A:1,C:1):1,B:2);"), rooted: true }];

test("saving over a Nexus file replaces its trees and keeps every other block", () => {
  const before = "#NEXUS\n[made by; hand]\nBegin DATA;\n  Dimensions ntax=3 nchar=2;\n  Matrix\n  A AC\n  B 'x;y'\n  C GT\n;\nEnd;\n\n";
  const after = "\nbegin mrbayes;\n  mcmc ngen=10;\nend;\n";
  const old = "[the trees] begin trees;\n  translate 1 A, 2 B, 3 C;\n  tree old = [&R] ((1,2),3);\nend;";
  const saved = writeMultiTreeNexus(trees, `${before}${old}${after}Begin Trees;\ntree other = (A,B,C);\nEndblock;\n`);
  assert.ok(saved.startsWith(`${before}[the trees] begin trees;`));
  assert.ok(saved.includes(`end;${after}`));
  assert.deepEqual(readNexusTrees(saved).map((tree) => tree.name), ["new"]);
  // Saving again changes nothing.
  assert.equal(writeMultiTreeNexus(trees, saved), saved);
});

test("a Nexus file without trees gets a trees block; no original gives a new file", () => {
  assert.equal(readNexusTrees(writeMultiTreeNexus(trees, "#NEXUS\nbegin taxa;\nend;\n")).length, 1);
  assert.match(writeMultiTreeNexus(trees, "#NEXUS\nbegin taxa;\nend;\n"), /begin taxa;/);
  assert.match(writeMultiTreeNexus(trees), /^#NEXUS\n\nbegin trees;/);
});

test("only files Biloba wrote itself count as holding nothing but the tree", () => {
  for (const format of ["phyloxml", "nexml", "phyjson"]) {
    const own = writeTreeDocument(format, treeWithSaveableEdits("((A:1,'B b':2)90:1,(C:1,D:1)clade:0.5);"), { name: "t", rooted: true });
    assert.equal(mayHoldOtherData(own, format), false, format);
    assert.equal(mayHoldOtherData(null, format), true);
  }
  const xml = '<phyloxml xmlns="http://www.phyloxml.org"><phylogeny rooted="true"><clade><clade><name>A</name><sequence><mol_seq>ACGT</mol_seq></sequence></clade><clade><name>B</name></clade></clade></phylogeny></phyloxml>';
  assert.equal(convertTreeFileToTabs({ name: "a.xml", content: xml }, "phyloxml").length, 1);
  assert.equal(mayHoldOtherData(xml, "phyloxml"), true);
});

test("browser files with the same name get their own path; the same file keeps its path", async () => {
  const handle = (id) => ({ id, isSameEntry: async (other) => other.id === id });
  const handles = new Map();
  assert.equal(await rememberBrowserFile(handles, "tree.nwk", handle("a")), "tree.nwk");
  assert.equal(await rememberBrowserFile(handles, "tree.nwk", handle("b")), "tree (2).nwk");
  assert.equal(await rememberBrowserFile(handles, "tree.nwk"), "tree (3).nwk");
  assert.equal(await rememberBrowserFile(handles, "tree.nwk", handle("a")), "tree.nwk");
  assert.equal(handles.get("tree (2).nwk").id, "b");
});
