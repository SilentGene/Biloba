import assert from "node:assert/strict";
import test from "node:test";
import { readDatasetTable, upgradeLegacyDatasetHeaders, upgradeLegacyTableHeader } from "../src/datasets/table.js";

test("the first non-comment line is the header and needs no #", () => {
  const { header, records } = readDatasetTable("id\tcolor\nA\t#ff0000\nB\t#00ff00", "\t");
  assert.deepEqual(header, ["id", "color"]);
  assert.deepEqual(records.map((record) => record.cells), [["A", "#ff0000"], ["B", "#00ff00"]]);
});

test("every line starting with # is ignored, before or after the header", () => {
  const text = "# note about this table\n\nid\tvalue\n# A\t1\nB\t2\n   # indented comment\nC\t3";
  const { header, records } = readDatasetTable(text, "\t");
  assert.deepEqual(header, ["id", "value"]);
  assert.deepEqual(records.map((record) => record.cells[0]), ["B", "C"]);
});

test("line numbers count every line of the data block", () => {
  const { records } = readDatasetTable("# comment\nid\tvalue\n\nA\t1", "\t");
  assert.equal(records[0].lineNumber, 4);
  assert.equal(records[0].sourceLine, "A\t1");
});

test("a # in a cell value is kept", () => {
  const { records } = readDatasetTable("id,color\nA,#356638", ",");
  assert.deepEqual(records[0].cells, ["A", "#356638"]);
});

test("a header without an id column is rejected", () => {
  assert.throws(() => readDatasetTable("name\tvalue\nA\t1", "\t", { section: "[[dataset.heatmap]]" }), /\[\[dataset\.heatmap\]\] must start with a header row containing an id column/);
});

test("an old-style #id header is ignored and the error says to remove the #", () => {
  assert.throws(() => readDatasetTable("#id\tvalue\nA\t1", "\t"), /remove the # in front of the header row/);
  assert.throws(() => readDatasetTable("#id\tvalue", "\t"), /remove the # in front of the header row/);
});

test("an empty table is rejected", () => {
  assert.throws(() => readDatasetTable("# only a comment\n\n", "\t"), /must start with a header row/);
});

test("space separator splits on runs of whitespace", () => {
  const { header, records } = readDatasetTable("id  value\nA   1", " ");
  assert.deepEqual(header, ["id", "value"]);
  assert.deepEqual(records[0].cells, ["A", "1"]);
});

test("an old #id header is uncommented so the table reads again", () => {
  const upgraded = upgradeLegacyTableHeader("#id\tvalue\nA\t1\n", "\t");
  assert.equal(upgraded, "id\tvalue\nA\t1\n");
  assert.deepEqual(readDatasetTable(upgraded, "\t").header, ["id", "value"]);
});

test("the upgrade keeps other comments and finds the header after them", () => {
  assert.equal(upgradeLegacyTableHeader("# note\n  #id,color\nA,#356638", ","), "# note\n  id,color\nA,#356638");
});

test("the upgrade leaves new-format and unrelated tables alone", () => {
  for (const text of ["id\tvalue\nA\t1", "# id\tvalue\nid\tvalue\nA\t1", "# just a note\nA\t1", ""]) {
    assert.equal(upgradeLegacyTableHeader(text, "\t"), text);
  }
});

test("an old #id header in an empty table is upgraded", () => {
  assert.equal(upgradeLegacyTableHeader("#id\tvalue\n", "\t"), "id\tvalue\n");
});

test("dataset TOML upgrade uses each dataset's separator and touches only the header", () => {
  const legacy = [
    "[[dataset.heatmap]]",
    "name = \"Old\"",
    "sep = \",\"  # comma",
    "data = \"\"\"",
    "#id,a,b",
    "X,1,#2",
    "\"\"\"",
    ""
  ].join("\n");
  const upgraded = upgradeLegacyDatasetHeaders(legacy);
  assert.equal(upgraded, legacy.replace("#id,a,b", "id,a,b"));
  assert.equal(upgradeLegacyDatasetHeaders(upgraded), upgraded);
  const two = `${legacy}\n[[dataset.node]]\nname = "N"\nsep = '\\s'\ndata = """\n#id node_size\nA 3\n"""\n`;
  assert.equal(upgradeLegacyDatasetHeaders(two), two.replace("#id,a,b", "id,a,b").replace("#id node_size", "id node_size"));
});

test("dataset TOML upgrade reads an escaped tab separator", () => {
  const legacy = "[[dataset.node]]\nname = \"N\"\nsep = \"\\t\"\ndata = \"\"\"\n#id\tnode_size\nA\t3\n\"\"\"\n";
  assert.equal(upgradeLegacyDatasetHeaders(legacy), legacy.replace("#id\tnode_size", "id\tnode_size"));
});

test("the id column name is case-insensitive and comes back as id", () => {
  for (const name of ["ID", "Id", "iD"]) {
    const { header, records } = readDatasetTable(`${name}\tCompleteness\nSeamount-1\t74.47`, "\t");
    assert.deepEqual(header, ["id", "Completeness"]);
    assert.deepEqual(records[0].cells, ["Seamount-1", "74.47"]);
  }
});

test("other column names keep their case", () => {
  assert.deepEqual(readDatasetTable("Sample\tID\tValue\nx\tA\t1", "\t").header, ["Sample", "id", "Value"]);
});

test("an old #ID header is upgraded and a plain ID header is left alone", () => {
  assert.equal(upgradeLegacyTableHeader("#ID\tvalue\nA\t1", "\t"), "ID\tvalue\nA\t1");
  assert.equal(upgradeLegacyTableHeader("ID\tvalue\nA\t1", "\t"), "ID\tvalue\nA\t1");
  assert.throws(() => readDatasetTable("#ID\tvalue\nA\t1", "\t"), /remove the # in front of the header row/);
});
