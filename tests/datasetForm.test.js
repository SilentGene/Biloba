import test from "node:test";
import assert from "node:assert/strict";
import { withDatasetData } from "../src/datasets/formModel.js";
import { sheetFromText } from "../src/datasets/sheetModel.js";

test("replacing the data keeps the rest of the text", () => {
  const text = "# top\n[[dataset.heatmap]]\nname = \"A\" # n\ncolor_min = \"#fff\"\nsep = \"\\t\"\ndata = \"\"\"\nid\tA\nT1\t1\n\"\"\"\n";
  const next = withDatasetData(text, "id\tA\nT1\t9");
  assert.match(next, /^# top\n/);
  assert.match(next, /name = "A" # n/);
  assert.match(next, /color_min = "#fff"/);
  assert.equal(sheetFromText(next).rows[0].cells[1], "9");
  const literal = withDatasetData(text, "id\tA\nC:\\x\t1");
  assert.equal(sheetFromText(literal).rows[0].cells[0], "C:\\x");
});

test("a dataset without a data block cannot have its data replaced", () => {
  assert.throws(() => withDatasetData("[[dataset.heatmap]]\nname = \"A\"\n", "id\tA"));
});
