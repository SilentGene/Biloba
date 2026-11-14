import test from "node:test";
import assert from "node:assert/strict";
import { parseDatasetForm, previewColor } from "../src/datasets/formModel.js";

const heatmap = `[[dataset.heatmap]]
name = "Abundance"
sep = "\\t"
data = """
id\tA\tB
# a comment
T1\t0\t0.5
T2\t\t1
"""
`;

test("data preview reads the table with its comments", () => {
  const form = parseDatasetForm(heatmap);
  assert.equal(form.root, "heatmap");
  assert.deepEqual(form.lines[0], { cells: ["id", "A", "B"] });
  assert.deepEqual(form.lines[1], { comment: "# a comment" });
  assert.deepEqual(form.lines[3], { cells: ["T2", "", "1"] });
});

test("data preview splits on whitespace for the \\s separator", () => {
  const form = parseDatasetForm("[[dataset.node]]\nname = \"N\"\nsep = '\\s'\ndata = \"\"\"\nid shape\nT1 circle\n\"\"\"\n");
  assert.deepEqual(form.lines[1], { cells: ["T1", "circle"] });
});

test("an MSA keeps its FASTA text", () => {
  const form = parseDatasetForm("[[dataset.MSA]]\nname = \"M\"\ndata = \"\"\"\n>a\nAC-T\n\"\"\"\n");
  assert.equal(form.isText, true);
  assert.match(form.data, />a\nAC-T/);
});

test("colour preview", () => {
  assert.equal(previewColor("#12345678"), "#12345678");
  assert.equal(previewColor("Bold", "font_style"), "");
  assert.equal(previewColor("red", "font_style"), "");
});

test("replacing the data keeps the rest of the text", async () => {
  const { withDatasetData, dataBody } = await import("../src/datasets/formModel.js");
  const text = "# top\n[[dataset.heatmap]]\nname = \"A\" # n\ncolor_min = \"#fff\"\nsep = \"\\t\"\ndata = \"\"\"\nid\tA\nT1\t1\n\"\"\"\n";
  const form = parseDatasetForm(text);
  form.lines[1].cells[1] = "9";
  const next = withDatasetData(text, dataBody(form));
  assert.match(next, /name = "A" # n/);
  assert.match(next, /T1\t9/);
  assert.equal(parseDatasetForm(next).lines[1].cells[1], "9");
  const literal = withDatasetData(text, "id\tA\nC:\\x\t1");
  assert.equal(parseDatasetForm(literal).lines[1].cells[0], "C:\\x");
});
