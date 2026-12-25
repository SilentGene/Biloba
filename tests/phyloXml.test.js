import assert from "node:assert/strict";
import test from "node:test";
import { convertTreeFileToTabs } from "../src/io/newick.js";
import { parseNewickTree } from "../src/io/newickText.js";
import { treeToNeXml, treeToPhyloXml } from "../src/io/treeWriters.js";
import { DOMParser } from "./support/xmlDom.js";

globalThis.DOMParser ??= DOMParser;

const open = (content, format = "phyloxml") => convertTreeFileToTabs({ name: `tree.${format}`, path: `tree.${format}`, content }, format);
const save = (tab) => treeToPhyloXml(parseNewickTree(tab.newick), { name: tab.name, rooted: tab.rooted });
const clade = (inside) => `<clade>${inside}</clade>`;
const tip = (name, length = 1) => clade(`<name>${name}</name><branch_length>${length}</branch_length>`);
const phyloxml = (inside) => `<phyloxml xmlns="http://www.phyloxml.org">${inside}</phyloxml>`;

test("saving phyloXML again and again keeps the tree, its name and whether it is rooted", () => {
  for (const newick of ["((A:1,B:2):1,C:3);", "(A:1,B:2,(C:1,D:1):3);", "((A:1,B:2)Clade_1:1,C:3)Root:0.5;"]) {
    for (const rooted of [true, false]) {
      let tab = { name: "R&D <1>", newick, rooted };
      for (let round = 0; round < 3; round += 1) {
        [tab] = open(save(tab));
        assert.deepEqual({ name: tab.name, newick: tab.newick, rooted: tab.rooted }, { name: "R&D <1>", newick, rooted });
      }
    }
  }
});

test("levels that earlier saves put around a phyloXML tree are removed", () => {
  const tree = clade(clade(tip("A") + tip("B")) + tip("C"));
  const [tab] = open(phyloxml(`<phylogeny>${clade(clade(tree))}</phylogeny>`));
  assert.equal(tab.newick, "((A:1,B:1),C:1);");
  assert.equal(tab.rooted, true);
});

test("a root clade with one child is kept when it has a name or a length", () => {
  const inner = clade(tip("A") + tip("B"));
  assert.equal(open(phyloxml(`<phylogeny>${clade(`<name>Top</name>${inner}`)}</phylogeny>`))[0].newick, "((A:1,B:1))Top;");
  assert.equal(open(phyloxml(`<phylogeny>${clade(`<branch_length>2</branch_length>${inner}`)}</phylogeny>`))[0].newick, "((A:1,B:1)):2;");
});

test("each phylogeny of a file keeps its own rooted mark, and unrooted ones are not skipped", () => {
  const pair = clade(tip("A") + tip("B"));
  const three = clade(tip("A") + tip("B") + tip("C"));
  const tabs = open(phyloxml(
    `<!-- <phylogeny rooted="true"/> --><phylogeny rooted="false"><name>one</name>${pair}</phylogeny>`
    + `<phylogeny rerootable="false" rooted='true'>${three}</phylogeny><phylogeny>${pair}</phylogeny><phylogeny>${three}</phylogeny>`
  ));
  assert.deepEqual(tabs.map((tab) => tab.rooted), [false, true, true, false]);
  assert.deepEqual(tabs.map((tab) => tab.name), ["one", "Tree 2", "Tree 3", "Tree 4"]);
});

test("prefixed phyloXML is read with its rooted mark", () => {
  const text = phyloxml(`<phylogeny rooted="false">${clade(tip("A") + tip("B"))}</phylogeny>`)
    .replace("xmlns=", "xmlns:phy=").replace(/<(\/?)(\w)/g, "<$1phy:$2");
  const [tab] = open(text);
  assert.equal(tab.newick, "(A:1,B:1);");
  assert.equal(tab.rooted, false);
});

test("a saved NeXML file is read back as the same tree", () => {
  const newick = "((A:1,B:2):1,C:3);";
  assert.equal(open(treeToNeXml(parseNewickTree(newick)), "nexml")[0].newick, newick);
});

const confidence = (value, type = "bootstrap") => `<confidence type="${type}">${value}</confidence>`;
const supported = (inside) => phyloxml(`<phylogeny rooted="true">${clade(clade(inside + tip("A") + tip("B")) + tip("C"))}</phylogeny>`);

test("phyloXML confidence is read as the clade's support", () => {
  assert.equal(open(supported(confidence(" 95 ")))[0].newick, "((A:1,B:1)95,C:1);");
  assert.equal(open(supported(confidence("0.98", "")))[0].newick, "((A:1,B:1)0.98,C:1);");
  assert.equal(open(supported(`<name>Clade_1</name>${confidence(95)}`))[0].newick, "((A:1,B:1)Clade_1[&support=95],C:1);");
});

test("support survives saving phyloXML again and again", () => {
  for (const newick of [
    "((A:1,B:2)95:1,C:3);",
    "((A:1,B:2)0:1,C:3);",
    "((A:1,B:2)76.5/88:1,C:3);",
    "((A:1,B:2)Clade_1[&support=95]:1,C:3);"
  ]) {
    let tab = { name: "t", newick, rooted: true };
    for (let round = 0; round < 3; round += 1) {
      [tab] = open(save(tab));
      assert.equal(tab.newick, newick);
    }
  }
});

test("further confidence values, and those of tips, are kept with their types", () => {
  const text = supported(confidence(95) + confidence(0.99, "posterior") + confidence("n/a", "note")).replace("<name>C</name>", `<name>C</name>${confidence(7, "x&amp;y")}`);
  let [tab] = open(text);
  for (let round = 0; round < 3; round += 1) {
    const saved = save(tab);
    assert.match(saved, /<confidence type="support">95<\/confidence>/);
    assert.match(saved, /<confidence type="posterior">0\.99<\/confidence>/);
    assert.match(saved, /<confidence type="note">n\/a<\/confidence>/);
    assert.match(saved, /<confidence type="x&amp;y">7<\/confidence>/);
    assert.equal(saved.match(/<confidence/g).length, 4);
    [tab] = open(saved);
  }
});
