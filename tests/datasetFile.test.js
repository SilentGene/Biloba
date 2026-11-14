import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { datasetFileParts, describeDataset, isBilobaDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { splitDatasetDocuments, tomlTextBlock } from "../src/datasets/toml.js";

const examples = new URL("../docs/dataset_examples/", import.meta.url);

test("every example dataset opens", () => {
  for (const name of readdirSync(examples)) {
    for (const part of datasetFileParts(readFileSync(new URL(name, examples), "utf8"))) {
      const info = describeDataset(part.parseText);
      assert.ok(info.items > 0, name);
      assert.ok(!info.type.startsWith("DATASET_"), name);
    }
  }
});

const nodeDataset = (rows, name = 'name = "Nodes"') => `[[dataset.node]]
${name}
sep = "\\t"
data = """
id\tnode_size\tshape
${rows}
"""
`;

test("a TOML syntax error says which line and column", () => {
  assert.throws(
    () => describeDataset(nodeDataset("A\t3\tcircle", "name = Nodes")),
    /^Error: Line 2, column 8: invalid value \(text values need quotes/
  );
});

test('sep = "\\s" is a TOML error that says to write it in single quotes', () => {
  assert.throws(
    () => describeDataset(nodeDataset("A 3 circle").replace('sep = "\\t"', 'sep = "\\s"')),
    /^Error: Line 3, column \d+: .*write sep = '\\s' in single quotes/
  );
});

test("sep = '\\s' splits on any run of spaces and tabs", () => {
  const info = describeDataset(nodeDataset("A  3 \t circle").replace('sep = "\\t"', "sep = '\\s'").replace("id\tnode_size\tshape", "id node_size   shape"));
  assert.deepEqual(info.rows.map((row) => [row.id, row.size, row.shape]), [["A", 3, "circle"]]);
});

test("a bad cell says which file line, column and value", () => {
  assert.throws(
    () => describeDataset(nodeDataset("A\t3\tcircle\nB\tbig\tcircle")),
    { message: 'Line 7: node_size "big" for B must be a number above 0' }
  );
  assert.throws(
    () => describeDataset(nodeDataset("A\t3\tblob")),
    /^Error: Line 6: shape "blob" for A must be one of /
  );
});

test("wrong types in the dataset table are named", () => {
  assert.throws(() => describeDataset(nodeDataset("A\t3\tcircle", "name = 5")), /\[\[dataset\.node\]\] name must be text/);
  assert.throws(
    () => describeDataset(nodeDataset("A\t3\tcircle").replace('sep = "\\t"', "sep = 1")),
    /\[\[dataset\.node\]\] sep must be text/
  );
  assert.throws(
    () => describeDataset('[[dataset.node]]\nname = "N"\ndata = 3\n'),
    /\[\[dataset\.node\]\] data must be a multi-line text block/
  );
  assert.throws(() => describeDataset('[[dataset.node]]\nname = "N"\n'), /\[\[dataset\.node\]\] is missing data/);
});

test("escapes in the data block are read as TOML", () => {
  const info = describeDataset('[[dataset.heatmap]]\nname = "H"\nsep = ","\ndata = """\nid,x\\u0041\nA,1\n"""\n');
  assert.deepEqual(info.columns, ["xA"]);
});

test("settings sit directly in the dataset table and are grouped by section when read", () => {
  const text = `[[dataset.bar]]
name = "Genome quality"
bar_style = "grouped"
show_values = true
color_palette = ["#1f77b4", "#ff7f0e"]
label_font_size = 9
sep = "\\t"
data = """
id\tCompleteness\tContamination
GCA_001234\t79.8\t2.7
"""
`;
  const info = describeDataset(text);
  assert.deepEqual(info.config, {
    general: { name: "Genome quality", bar_style: "grouped" },
    value: { show_values: true },
    bar: { color_palette: ["#1f77b4", "#ff7f0e"] },
    label: { label_font_size: 9 }
  });
  assert.equal(datasetEditableText({ ...info, sourceContent: null }), text);
});

test("a file with several datasets opens each one, in file order", () => {
  const text = `# two datasets
[[dataset.heatmap]]
name = "First"
data = """
id\ta
X\t1
"""

[[dataset.leaf_label]]
name = "Second"
data = """
id\tfont_color
[X]\t#00ff00
X\t#ff0000
"""

[[dataset.heatmap]]
name = "Third"
data = """
id\tb
X\t2
"""
`;
  assert.deepEqual(splitDatasetDocuments(text).map((part) => [part.root, part.line]), [["heatmap", 1], ["leaf_label", 8], ["heatmap", 16]]);
  const infos = datasetFileParts(text).map((part) => describeDataset(part.parseText));
  assert.deepEqual(infos.map((info) => [info.type, info.name]), [["HEATMAP", "First"], ["LEAF_LABEL", "Second"], ["HEATMAP", "Third"]]);
  assert.throws(() => describeDataset(text), /Found 3 datasets/);
  assert.equal(isBilobaDataset(text), true);
  assert.equal(isBilobaDataset(`[trees]\nA = '(a,b);'\n\n${text}`), false);
});

test("data with backslashes is written so it reads back the same", () => {
  assert.equal(tomlTextBlock("id\tx\nA\t1"), '"""\nid\tx\nA\t1\n"""');
  assert.equal(tomlTextBlock("a\\b"), "'''\na\\b\n'''");
  const dataset = {
    type: "LEAF_LABEL",
    name: "Labels",
    rows: [{ id: "A", newLabel: "C:\\data\\x" }, { id: "B", newLabel: 'say """hi"""' }]
  };
  const reread = describeDataset(datasetEditableText(dataset));
  assert.deepEqual(reread.rows.map((row) => row.newLabel), ["C:\\data\\x", 'say """hi"""']);
});

test("a dataset without sep splits its table on spaces and tabs", () => {
  const info = describeDataset(`[[dataset.node]]\nname = "Nodes"\ndata = """\nid   shape\tfill\nA Circle  #ff0000\nB\tStar\t#00ff00\n"""\n`);
  assert.equal(info.items, 2);
  assert.equal(info.rows[0].shape, "circle");
  assert.equal(info.rows[1].fillColor, "#00ff00");
});
