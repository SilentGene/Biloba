import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DATASET_DOC, datasetDocs } from "../scripts/dataset-docs.js";
import { guideTypeOrder } from "../src/ui/datasetGuide/guideContent.js";

test("docs/formats/dataset.md matches the in-app dataset guide", () => {
  const written = readFileSync(DATASET_DOC, "utf8").replace(/\r\n/g, "\n");
  assert.equal(written, datasetDocs().markdown,
    "docs/formats/dataset.md is out of date: run python docs/build.py --update (or node scripts/dataset-docs.js)");
});

test("the dataset page has a section, drawing and example for every guide type", () => {
  const { markdown, translations } = datasetDocs();
  for (const type of guideTypeOrder) {
    assert.ok(markdown.includes(`\`[[dataset.${type}]]\``), type);
    assert.ok(markdown.includes(`../_static/datasets/${type}.svg`), type);
    assert.ok(markdown.includes(`[[dataset.${type}]]\nname = `), type);
  }
  for (const [english, chinese] of Object.entries(translations)) assert.ok(chinese, english);
});
