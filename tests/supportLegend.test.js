import assert from "node:assert/strict";
import test from "node:test";
import { cachedNewickTree } from "../src/io/newick.js";
import { supportLegendSource } from "../src/model/legends.js";
import { bootstrapSymbolPresets, createDefaultSettings } from "../src/model/settings.js";
import { collectNodeLabelRange } from "../src/model/tree.js";

const rangesOf = (newick) => {
  const tree = cachedNewickTree(newick);
  return Object.fromEntries(["bootstrap", "sh-alrt", "branch-length"].map((source) => [source, collectNodeLabelRange(tree, source)]));
};
const ranges = rangesOf("(((a:1,b:1)80:1,c:1)100:1,d:1);");
const settings = (more) => ({ ...createDefaultSettings(), nodeLabelStyle: "different-symbols", ...more });

test("each symbol rule becomes a legend entry with its range and look", () => {
  const { name, entries } = supportLegendSource(settings({ symbolRules: bootstrapSymbolPresets[2].rules }), ranges);
  assert.equal(name, "Bootstrap");
  assert.deepEqual(entries.map((entry) => entry.label), ["71\u201390", "91\u201399", "100"]);
  assert.deepEqual(entries[0], { label: "71\u201390", fillColor: "#e4e4e4", strokeColor: "#000000", strokeWidth: 1, shape: "circle" });
});

test("one symbol for all values gives one entry with the display range", () => {
  const { entries } = supportLegendSource(settings({
    nodeLabelStyle: "symbol", nodeLabelMin: 70, nodeLabelMax: 100, symbolShape: "rectangle", symbolFillColor: "#ff0000"
  }), ranges);
  assert.deepEqual(entries, [{ label: "70\u2013100", fillColor: "#ff0000", strokeColor: "#000000", strokeWidth: 1, shape: "square" }]);
});

test("SH-aLRT is offered under its own name", () => {
  const pairs = rangesOf("(((a:1,b:1)76.5/88:1,c:1)90/99:1,d:1);");
  assert.equal(supportLegendSource(settings({ nodeLabelSource: "sh-alrt" }), pairs).name, "SH-aLRT");
});

test("nothing is offered when no support symbols are drawn", () => {
  assert.equal(supportLegendSource(settings({ showBootstrap: false }), ranges), null);
  assert.equal(supportLegendSource(settings({ nodeLabelStyle: "text" }), ranges), null);
  assert.equal(supportLegendSource(settings({ nodeLabelSource: "branch-length" }), ranges), null);
  assert.equal(supportLegendSource(settings({ symbolRules: [] }), ranges), null);
  assert.equal(supportLegendSource(settings(), rangesOf("((a:1,b:1):1,c:1);")), null);
});
