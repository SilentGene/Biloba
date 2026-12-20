import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { datasetTypeKinds, datasetTypeSummary, projectDatasetTypes } from "../src/io/projectDatasetTypes.js";
import { datasetRootByType } from "../src/datasets/parse.js";
import { readProjectToml } from "../src/io/projectFile.js";

test("a project's dataset types are read from its [[dataset.<type>]] headers", () => {
  const text = [
    "notes = '[[dataset.fake]] in a note'",
    "[trees]",
    "tree = '(a,b);'",
    "[[dataset.heatmap]]",
    "name = 'A'",
    "  [[dataset.MSA]] # aligned",
    "[[dataset.heatmap]]",
    "# [[dataset.bar]]"
  ].join("\r\n");
  assert.deepEqual(projectDatasetTypes(text), ["heatmap", "MSA", "heatmap"]);
  assert.deepEqual(projectDatasetTypes(""), []);
});

test("the example project's types are those of its datasets", () => {
  const text = readFileSync(new URL("../examples/showcase/showcase.toml", import.meta.url), "utf8");
  const read = readProjectToml(text).datasets.map((dataset) => datasetRootByType[dataset.type]);
  assert.deepEqual(projectDatasetTypes(text), read);
});

test("each type is shown once with its count, in the order of the kinds", () => {
  assert.deepEqual(datasetTypeSummary(["heatmap", "timescale", "leaf_label", "heatmap", "something_new"]), [
    { type: "leaf_label", count: 1, kind: "tree" },
    { type: "heatmap", count: 2, kind: "track" },
    { type: "timescale", count: 1, kind: "time" },
    { type: "something_new", count: 1, kind: "other" }
  ]);
  assert.deepEqual(datasetTypeSummary([]), []);
});

test("every dataset type Biloba saves has a kind", () => {
  assert.deepEqual(datasetTypeKinds.map(([type]) => type).sort(), Object.values(datasetRootByType).sort());
});
