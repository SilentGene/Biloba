// Translation lookup without React or the DOM, so plain modules (parsers, status and error
// messages) and the unit tests can use it. Keys are the English text; t(text, { name })
// looks the text up exactly as written in translations.tsv and fills in the values. Nothing is ever
// translated automatically: text that does not go through t() (tip names, dataset names, notes) stays
// as it is. `scripts/i18n-check.js` checks that every key used here has a row in the TSV.

/** @typedef {Record<string, Record<string, string>>} Dictionaries */

export const sourceLanguage = "en";

/** @type {Dictionaries} */
let dictionaries = {};
let activeLanguage = sourceLanguage;

/**
 * Reads translations.tsv: a header row of language codes (English first), then one row per text.
 * @param {string} source
 * @returns {{ languages: string[], rows: { line: number, key: string, cells: string[] }[], dictionaries: Dictionaries }}
 */
export function parseTranslationsTsv(source) {
  const [headerLine = "", ...dataLines] = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const languages = headerLine.split("\t").map((value) => value.trim());
  /** @type {Dictionaries} */
  const parsed = Object.fromEntries(languages.slice(1).map((language) => [language, {}]));
  const rows = [];
  dataLines.forEach((line, index) => {
    if (!line.trim()) return;
    const cells = line.split("\t").map((value) => value.trim());
    const key = cells[0];
    if (!key) return;
    rows.push({ line: index + 2, key, cells });
    languages.slice(1).forEach((language, column) => {
      const translation = cells[column + 1];
      if (translation) parsed[language][key] = translation;
    });
  });
  return { languages, rows, dictionaries: parsed };
}

/** @param {Dictionaries} next */
export function setTranslations(next) {
  dictionaries = next || {};
}

/** @param {string} language */
export function setCurrentLanguage(language) {
  activeLanguage = language || sourceLanguage;
}

export function currentLanguage() {
  return activeLanguage;
}

/**
 * @param {string} template
 * @param {Record<string, unknown>} [values]
 */
export function interpolate(template, values) {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name) => (values[name] ?? whole).toString());
}

/**
 * @param {string} language
 * @param {string} key English text
 * @param {Record<string, unknown>} [values]
 */
export function translate(language, key, values) {
  if (typeof key !== "string" || !key) return key;
  const text = language === sourceLanguage ? key : dictionaries[language]?.[key] ?? key;
  return interpolate(text, values);
}

/**
 * Translates into the current interface language. In React components use `useLanguage().t`
 * instead, so the component renders again when the language changes.
 * @param {string} key English text
 * @param {Record<string, unknown>} [values]
 */
export function t(key, values) {
  return translate(activeLanguage, key, values);
}

/**
 * Marks English text that is translated later with t(variable), such as option labels kept in a
 * list. Returns the text unchanged; it only lets the check script find the key.
 * @template {string} T
 * @param {T} key
 * @returns {T}
 */
export function msg(key) {
  return key;
}

/**
 * Copies select options or menu items with their label and hint translated (marked with msg()).
 * @template {{ label?: string, hint?: string }} O
 * @param {O[]} options
 * @param {(key: string) => string} [translateFn]
 * @returns {O[]}
 */
export function translateOptions(options, translateFn = t) {
  return options.map((option) => ({
    ...option,
    ...(typeof option.label === "string" ? { label: translateFn(option.label) } : {}),
    ...(typeof option.hint === "string" ? { hint: translateFn(option.hint) } : {})
  }));
}
