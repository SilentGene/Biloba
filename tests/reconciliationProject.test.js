import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { parseNewick, treeXmlForReader } from "../src/io/newick.js";
import {
  projectToToml,
  projectToNexus,
  readProjectToml,
} from "../src/io/projectFile.js";
import {
  asProject,
  archiveText,
  finderKind,
  projectInfo,
} from "../src/library/project.js";
import {
  prepare,
  parseAle,
  viewSample,
  reconcileLca,
  untangle,
  walk,
} from "../src/reconciliation/model.js";
import { reconciliationProject } from "../src/reconciliation/project.js";

const styles = [
  { color: "#246353", stroke: 2, size: 15 },
  { color: "#345985", stroke: 3, size: 17 },
];
for (const dated of [true, false]) {
  test(
    "editable exports keep the selected " +
      (dated ? "dated" : "undated") +
      " sample and original species lengths",
    () => {
      const file = dated ? "clockDemo" : "demo";
      const { trees, raw } = JSON.parse(
        readFileSync(
          new URL("../src/reconciliation/" + file + ".json", import.meta.url),
        ),
      );
      const pair = prepare(...trees, "", false, dated);
      const result = parseAle(raw, pair, 50);
      const index = 22;
      const view = untangle(viewSample(pair, result, index));
      const build = (only) =>
        reconciliationProject({ trees, view, result, index, styles, only });
      const both = build(null);
      const content = gunzipSync(
        gzipSync(archiveText(both, projectInfo(both))),
      ).toString();
      const dual = asProject({ content }, "bba");
      assert.deepEqual(dual.warnings, []);
      assert.match(dual.notes, /23 \/ 50/);
      assert.equal(dual.trees.length, 2);
      assert.equal(dual.trees[0].newick.includes(":4"), dated);
      assert.equal(dual.trees[0].newick.includes(":1"), dated);
      const genes = readProjectToml(projectToToml(build(1)));
      assert.equal(genes.trees.length, 1);
      assert.equal(genes.settings.branchWidth, 3);
      assert.equal(genes.trees[0].newick, dual.trees[1].newick);
      assert.equal(build(0).settings.useBranchLengths, dated);
      const observed = [];
      walk(parseNewick(genes.trees[0].newick), (node) => {
        if (node.annotation.reconciliation)
          observed.push(node.annotation.reconciliation);
        if (!node.children.length) assert.ok(pair.links.has(node.name));
      });
      assert.deepEqual(
        observed.sort(),
        Object.values(view.events)
          .map((e) => e.event)
          .sort(),
      );
      for (const [name, content] of [
        ["a.biloba.toml", projectToToml(both)],
        ["a.nex", projectToNexus(both)],
      ]) {
        const file = { name, content };
        const restored = asProject(file, finderKind(file));
        assert.deepEqual(restored.trees, dual.trees);
        assert.equal(restored.datasets.length, dual.datasets.length);
      }
    },
  );
}
test("LCA events cannot leak across identically named species and gene tips", () => {
  const trees = [
    { name: "same", newick: "((A,B),C);" },
    { name: "same", newick: "((A,C),B);" },
  ];
  const pair = prepare(...trees, "", true);
  const result = reconcileLca(pair);
  const p = reconciliationProject({
    trees,
    styles,
    view: viewSample(pair, result),
    result,
    index: 0,
  });
  assert.notEqual(p.trees[0].name, p.trees[1].name);
  assert.equal(p.datasets.length, 0);
  assert.doesNotMatch(p.trees[0].newick, /reconciliation/);
  assert.match(p.trees[1].newick, /reconciliation=D/);
});
test("Finder recognises shared suffixes, XML namespaces and old Biloba NeXML", () => {
  for (const [name, content, kind] of [
    ["tree.NXS", "begin trees;", "nexus"],
    ["tree.TXT", "#NEXUS", "nexus"],
    ["clock.XML", "<phyloxml>", "phyloxml"],
    ["gene.xml", "<nex:nexml>", "nexml"],
    ["tree.JSON", "{}", "phyjson"],
    ["tree.TRE", "(a,b);", "newick"],
    ["x.BBA", "", "bba"],
  ])
    assert.equal(
      finderKind({ name, ext: name.slice(name.lastIndexOf(".")), content }),
      kind,
    );
  const legacy =
    '<nex:nexml xmlns:nex="http://www.nexml.org/2009"><nex:tree/></nex:nexml>';
  const fixed = treeXmlForReader(legacy, "nexml");
  assert.match(fixed, / xmlns="http:\/\/www.nexml.org\/2009"/);
  assert.match(fixed, /<tree\/>/);
  assert.equal(treeXmlForReader(fixed, "nexml"), fixed);
});
