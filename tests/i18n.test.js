import test from "node:test";
import assert from "node:assert/strict";
import { checkTranslations } from "../scripts/i18n-check.js";
import { interpolate, msg, parseTranslationsTsv, setCurrentLanguage, setTranslations, t, translate, translateOptions } from "../src/i18nCore.js";

test("every key used in t() or msg() has a row in translations.tsv", () => {
  assert.deepEqual(checkTranslations().missing, []);
});

test("translations.tsv has no rows the code does not use, and no duplicates", () => {
  const { unused, duplicates } = checkTranslations();
  assert.deepEqual(unused, []);
  assert.deepEqual(duplicates, []);
});

test("every language translates every row, with the same placeholders as the English", () => {
  const { coverage, placeholderMismatch } = checkTranslations();
  for (const { language, empty } of coverage) assert.deepEqual(empty, [], `${language} has untranslated rows`);
  assert.deepEqual(placeholderMismatch, []);
});

test("t() keys are plain text; variables are passed as values", () => {
  assert.deepEqual(checkTranslations().templateCalls, []);
});

test("lookup is exact: no case folding and no partial matches", () => {
  const { dictionaries } = parseTranslationsTsv("en\tzh-CN\nOpen\t打开\nDeleted {name}\t已删除 {name}\n");
  setTranslations(dictionaries);
  try {
    assert.equal(translate("zh-CN", "Open"), "打开");
    assert.equal(translate("zh-CN", "open"), "open");
    assert.equal(translate("zh-CN", "Open file"), "Open file");
    assert.equal(translate("zh-CN", "Deleted {name}", { name: "Open" }), "已删除 Open");
    assert.equal(translate("en", "Deleted {name}", { name: "x" }), "Deleted x");
    setCurrentLanguage("zh-CN");
    assert.equal(t("Open"), "打开");
    assert.deepEqual(translateOptions([{ value: "a", label: msg("Open"), hint: "Open" }]), [{ value: "a", label: "打开", hint: "打开" }]);
  } finally {
    setCurrentLanguage("en");
    setTranslations({});
  }
});

test("interpolate leaves unknown placeholders and fills zero", () => {
  assert.equal(interpolate("{a} of {b}", { a: 0 }), "0 of {b}");
});
