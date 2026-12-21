import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { DATASET_DOC_DIR, datasetDocs } from "../scripts/dataset-docs.js";
import { datasetDocPages, datasetTypePages, joinDatasetDocPages } from "../src/automation/datasetDocPages.js";
import { guideTypeOrder } from "../src/ui/datasetGuide/guideContent.js";

test("docs/formats/dataset/*.md match the in-app dataset guide", () => {
  const { pages } = datasetDocs();
  assert.deepEqual(Object.keys(pages), datasetDocPages);
  for (const [name, markdown] of Object.entries(pages)) {
    const written = readFileSync(path.join(DATASET_DOC_DIR, `${name}.md`), "utf8").replace(/\r\n/g, "\n");
    assert.equal(written, markdown,
      `docs/formats/dataset/${name}.md is out of date: run python docs/build.py --update (or node scripts/dataset-docs.js)`);
  }
});

test("every guide type has its page, with drawing and example", () => {
  assert.deepEqual(Object.keys(datasetTypePages), guideTypeOrder);
  const { pages, translations } = datasetDocs();
  for (const type of guideTypeOrder) {
    const markdown = pages[datasetTypePages[type]];
    assert.ok(markdown.includes(`\`[[dataset.${type}]]\``), type);
    assert.ok(markdown.includes(`../../_static/datasets/${type}.svg`), type);
    assert.ok(markdown.includes(`[[dataset.${type}]]\nname = `), type);
    assert.ok(pages.index.includes(`(${datasetTypePages[type]}.md)`), type);
  }
  for (const [english, chinese] of Object.entries(translations)) assert.ok(chinese, english);
});

test("the dataset pages join into one text for AI clients", () => {
  const { pages } = datasetDocs();
  const text = joinDatasetDocPages(pages);
  assert.ok(text.startsWith("# Biloba dataset files"));
  for (const type of guideTypeOrder) assert.ok(text.includes(`\`[[dataset.${type}]]\``), type);
});
