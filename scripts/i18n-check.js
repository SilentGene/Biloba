// Checks src/translations.tsv against the code: keys used in t("…") / msg("…") but missing from the
// TSV, rows no code uses, empty cells per language (coverage), duplicate rows and t() calls with a
// template literal (the key must be the plain English text; pass variables as values).
//
//   node scripts/i18n-check.js            report, exit 1 on problems
//   node scripts/i18n-check.js --missing  print only the missing keys, one per line
//
// tests/i18n.test.js runs the same checks.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseTranslationsTsv } from "../src/i18nCore.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "src");
const tsvPath = join(srcDir, "translations.tsv");

// The MCP/automation layer answers an AI client in English; the dataset guide carries its own
// English and Chinese text (docs are generated from it).
const skippedPaths = ["src/automation/", "src/ui/datasetGuide/"];

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(js|jsx)$/.test(entry.name) ? [path] : [];
  });
}

function unquote(literal) {
  const quote = literal[0];
  const body = literal.slice(1, -1);
  if (quote === "\"") return JSON.parse(literal);
  return JSON.parse(`"${body.replace(/\\'/g, "'").replace(/\\`/g, "`").replace(/"/g, "\\\"")}"`);
}

const callPattern = /(?<![\w$])(?:t|msg)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)/g;

/** Keys used by the code: Map key → list of "file:line". Also t() calls with `${…}` in the key. */
export function collectUsedKeys() {
  const used = new Map();
  const templateCalls = [];
  for (const file of sourceFiles(srcDir)) {
    const path = relative(root, file).replace(/\\/g, "/");
    if (skippedPaths.some((skipped) => path.startsWith(skipped))) continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(callPattern)) {
      const line = text.slice(0, match.index).split("\n").length;
      const literal = match[1];
      if (literal.startsWith("`") && literal.includes("${")) {
        templateCalls.push(`${path}:${line}`);
        continue;
      }
      const key = unquote(literal);
      if (!used.has(key)) used.set(key, []);
      used.get(key).push(`${path}:${line}`);
    }
  }
  return { used, templateCalls };
}

export function readTranslations() {
  return parseTranslationsTsv(readFileSync(tsvPath, "utf8"));
}

export function checkTranslations() {
  const { languages, rows } = readTranslations();
  const { used, templateCalls } = collectUsedKeys();
  const keys = new Set();
  const duplicates = [];
  for (const row of rows) {
    if (keys.has(row.key)) duplicates.push(`${row.line}: ${row.key}`);
    keys.add(row.key);
  }
  const missing = [...used.keys()].filter((key) => !keys.has(key));
  const unused = rows.filter((row) => !used.has(row.key)).map((row) => `${row.line}: ${row.key}`);
  const coverage = languages.slice(1).map((language, column) => {
    const empty = rows.filter((row) => !row.cells[column + 1]).map((row) => `${row.line}: ${row.key}`);
    return { language, translated: rows.length - empty.length, total: rows.length, empty };
  });
  const placeholderMismatch = [];
  for (const row of rows) {
    const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(",");
    const expected = names(row.key);
    languages.slice(1).forEach((language, column) => {
      const cell = row.cells[column + 1];
      if (cell && names(cell) !== expected) placeholderMismatch.push(`${row.line} ${language}: ${row.key}`);
    });
  }
  return { used, missing, unused, duplicates, coverage, templateCalls, placeholderMismatch };
}

function main() {
  const result = checkTranslations();
  if (process.argv.includes("--missing")) {
    result.missing.forEach((key) => console.log(key));
    return;
  }
  const sections = [
    ["Used in code but missing from translations.tsv", result.missing.map((key) => `${key}  (${result.used.get(key)[0]})`)],
    ["Rows no code uses", result.unused],
    ["Duplicate rows", result.duplicates],
    ["t() with a template literal (use values instead)", result.templateCalls],
    ["Placeholders differ from the English", result.placeholderMismatch]
  ];
  let failed = false;
  for (const [title, items] of sections) {
    if (!items.length) continue;
    failed = true;
    console.log(`\n${title} (${items.length}):`);
    items.forEach((item) => console.log(`  ${item}`));
  }
  console.log("\nCoverage:");
  for (const { language, translated, total, empty } of result.coverage) {
    console.log(`  ${language.padEnd(6)} ${translated}/${total}`);
    if (empty.length) failed = true;
  }
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
