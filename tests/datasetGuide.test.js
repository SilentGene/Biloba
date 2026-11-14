import assert from "node:assert/strict";
import test from "node:test";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetGuideText, guideTypeOrder, isColumnName } from "../src/ui/datasetGuide/guideContent.js";
import { guideExamples } from "../src/ui/datasetGuide/guideExamples.js";
import { highlightDatasetToml } from "../src/ui/datasetGuide/highlightToml.js";

test("every example in the dataset guide opens as its dataset type", () => {
  for (const type of guideTypeOrder) {
    const info = describeDataset(guideExamples[type]);
    assert.equal(info.type, type.toUpperCase(), type);
    assert.ok(info.items >= 2, type);
  }
});

test("each guide language covers every page and dataset type", () => {
  const english = datasetGuideText("en");
  for (const language of ["en", "zh-CN", "zh-TW"]) {
    const guide = datasetGuideText(language);
    for (const key of ["title", "copy", "copied", "exampleHeading", "dataHeading", "columnsNote", "settingsHeading"]) {
      assert.equal(typeof guide[key], "string", `${language} ${key}`);
    }
    assert.equal(guide.overview.steps.length, english.overview.steps.length, language);
    assert.equal(guide.ids.rows.length, english.ids.rows.length, language);
    for (const type of guideTypeOrder) {
      const text = guide.types[type];
      assert.ok(text?.name && text.summary, `${language} ${type}`);
      // Column and section names are the same in every language; only the explanations change.
      const columnNames = (columns) => columns.map(([name]) => name).filter((name, index) => isColumnName(type, index));
      assert.equal(text.columns.length, english.types[type].columns.length, `${language} ${type}`);
      assert.deepEqual(columnNames(text.columns), columnNames(english.types[type].columns), `${language} ${type}`);
      assert.deepEqual(text.settings.map(([section]) => section), english.types[type].settings.map(([section]) => section), `${language} ${type}`);
    }
  }
  assert.equal(datasetGuideText("ja"), english);
});

test("guide example highlighting keeps the text and marks tables and alignments", () => {
  for (const type of guideTypeOrder) {
    const lines = highlightDatasetToml(guideExamples[type]);
    assert.equal(lines.map((pieces) => pieces.map(([, text]) => text).join("")).join("\n"), guideExamples[type], type);
  }
  const kinds = (text) => highlightDatasetToml(text).map((pieces) => pieces.map(([kind]) => kind).join(" "));
  assert.deepEqual(kinds(`[[dataset.bar]]\nname = "x" # note\nsep = ','\ndata = """\n# c\nid,a\nT1,2\n"""`), [
    "section", "key punct string plain comment", "key punct string", "key punct delimiter", "comment", "header", "id plain", "delimiter"
  ]);
  assert.deepEqual(kinds(`[[dataset.MSA]]\ndata = """\n>T1\nMA-K\n>T2\nMAKK\n"""`), [
    "section", "key punct delimiter", "id", "plain", "id", "plain", "delimiter"
  ]);
});
