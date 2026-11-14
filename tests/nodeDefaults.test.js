import test from "node:test";
import assert from "node:assert/strict";
import { parseNodeDataset } from "../src/datasets/parse.js";
import { nodeSymbolStyleFromRow } from "../src/datasets/labelRules.js";

const text = `[[dataset.node]]
name = "Marks"
node_size = 6
shape = "Star"
fill = "#ff0000"
scope = "clade"
border_width = 2
sep = ','
data = """
id,fill
A,#00ff00
B
"""
`;

test("node dataset settings fill in what a row leaves empty", () => {
  const { rows, config } = parseNodeDataset(text);
  assert.equal(config.node.node_size, 6);
  assert.equal(rows[0].scope, undefined, "a row without scope does not invent one");
  const own = nodeSymbolStyleFromRow(rows[0], "n-1", "d", config.node);
  assert.equal(own.fillColor.toLowerCase(), "#00ff00", "the row's own value wins");
  assert.equal(own.shape, "star");
  assert.equal(own.size, 6);
  assert.equal(own.borderWidth, 2);
  assert.equal(own.scope, "clade");
  const inherited = nodeSymbolStyleFromRow(rows[1], "n-2", "d", config.node);
  assert.equal(inherited.fillColor.toLowerCase(), "#ff0000");
});

test("a node dataset without settings keeps the old behavior", () => {
  const { rows } = parseNodeDataset(`[[dataset.node]]\nname = "x"\nsep = ','\ndata = """\nid,shape\nA,Circle\n"""\n`);
  const style = nodeSymbolStyleFromRow(rows[0], "n-1", "d");
  assert.equal(style.scope, "node");
  assert.equal(style.shape, "circle");
  assert.equal(nodeSymbolStyleFromRow({ id: "A" }, "n-1", "d"), null);
});

test("invalid node settings are rejected", () => {
  assert.throws(() => parseNodeDataset(text.replace("node_size = 6", "node_size = 0")), /node_size/);
  assert.throws(() => parseNodeDataset(text.replace('shape = "Star"', 'shape = "Blob"')), /shape/);
});
