import test from "node:test";
import assert from "node:assert/strict";
import { defaultExportFileName } from "../src/io/exportFileName.js";

test("appends the export extension to the opened file name", () => {
  assert.equal(defaultExportFileName({ fileName: "tree.nwk" }, "svg"), "tree.nwk.svg");
  assert.equal(defaultExportFileName({ fileName: "tree.nwk" }, "pdf"), "tree.nwk.pdf");
  assert.equal(defaultExportFileName({ fileName: "tree.treefile" }, "png"), "tree.treefile.png");
});

test("keeps the name when it already has the export extension", () => {
  assert.equal(defaultExportFileName({ fileName: "figure.svg" }, "svg"), "figure.svg");
  assert.equal(defaultExportFileName({ fileName: "Figure.PDF" }, "pdf"), "Figure.PDF");
  assert.equal(defaultExportFileName({ fileName: "photo.jpeg" }, "jpg"), "photo.jpeg");
});

test("Save As names: Newick, Nexus project and TOML project", () => {
  assert.equal(defaultExportFileName({ fileName: "a.treefile" }, "nwk"), "a.treefile");
  assert.equal(defaultExportFileName({ fileName: "a.txt" }, "nwk"), "a.txt.nwk");
  assert.equal(defaultExportFileName({ fileName: "a.newick" }, "nwk"), "a.newick");
  assert.equal(defaultExportFileName({ fileName: "a.nwk" }, "nex"), "a.nwk.nex");
  assert.equal(defaultExportFileName({ fileName: "a.nexus" }, "nex"), "a.nexus");
  assert.equal(defaultExportFileName({ fileName: "a.nwk" }, "toml"), "a.nwk.toml");
  assert.equal(defaultExportFileName({ fileName: "a.biloba.toml" }, "toml"), "a.biloba.toml");
});

test("falls back to the path, the tree name, then a generic name", () => {
  assert.equal(defaultExportFileName({ filePath: "C:\\data\\a.nex" }, "svg"), "a.nex.svg");
  assert.equal(defaultExportFileName({ name: "Pasted tree" }, "png"), "Pasted tree.png");
  assert.equal(defaultExportFileName(null, "pdf"), "biloba-export.pdf");
});
