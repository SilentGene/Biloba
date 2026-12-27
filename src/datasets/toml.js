import { TomlError } from "smol-toml";
import { parseToml } from "../utils/parseToml.js";
import { contentWithoutByteOrderMark, datasetLines } from "./table.js";
import { t } from "../i18nCore.js";

// Dataset files hold one or more datasets, each a TOML table [[dataset.<type>]] with its name, its
// settings, its separator and its table as data = """ ... """:
//
//   [[dataset.bar]]
//   name = "Genome quality"
//   bar_style = "grouped"
//   sep = "\t"
//   data = """
//   id	Completeness	Contamination
//   GCA_001234	79.8	2.7
//   """
//
// A TOML reader groups [[dataset.<type>]] tables by type, so the order of datasets of different
// types is taken from the text: splitDatasetDocuments cuts a file at those headers.

const datasetHeaderPattern = /^\s*\[\[\s*dataset\s*\.\s*([A-Za-z0-9_-]+)\s*\]\]\s*(?:#.*)?$/;
const tableHeaderPattern = /^\s*\[/;

// The multi-line string delimiter (""" or ''') still open at the end of `line`, given the one open
// at its start ("" when none).
function openStringAfter(line, open) {
  let index = 0;
  let current = open;
  while (index < line.length) {
    if (current) {
      const end = line.indexOf(current, index);
      if (end < 0) return current;
      let backslashes = 0;
      while (current === "\"\"\"" && line[end - 1 - backslashes] === "\\") backslashes += 1;
      if (backslashes % 2 === 1) {
        index = end + 1;
        continue;
      }
      index = end + 3;
      current = "";
      continue;
    }
    const char = line[index];
    if (char === "#") return "";
    if (line.startsWith("\"\"\"", index) || line.startsWith("'''", index)) {
      current = line.slice(index, index + 3);
      index += 3;
      continue;
    }
    if (char === "\"") {
      index += 1;
      while (index < line.length && line[index] !== "\"") index += line[index] === "\\" ? 2 : 1;
      index += 1;
      continue;
    }
    if (char === "'") {
      const end = line.indexOf("'", index + 1);
      index = end < 0 ? line.length : end + 1;
      continue;
    }
    index += 1;
  }
  return current;
}

// Every table header line of the text that is not inside a multi-line string: its 0-based line
// and, for [[dataset.<type>]], the type.
function tableHeaders(lines) {
  const headers = [];
  let open = "";
  lines.forEach((line, index) => {
    if (!open && tableHeaderPattern.test(line)) headers.push({ index, root: line.match(datasetHeaderPattern)?.[1] || "" });
    open = openStringAfter(line, open);
  });
  return headers;
}

/**
 * The datasets of a file in file order: each one's type (the <type> of [[dataset.<type>]]), its
 * text from that header to the next table header, and the 0-based line its header is on.
 * @param {string} content
 * @returns {{ root: string, text: string, line: number }[]}
 */
export function splitDatasetDocuments(content) {
  const lines = datasetLines(content);
  const headers = tableHeaders(lines);
  return headers.flatMap(({ index, root }, position) => {
    if (!root) return [];
    const end = headers[position + 1]?.index ?? lines.length;
    return [{ root, text: lines.slice(index, end).join("\n").trimEnd(), line: index }];
  });
}

// The dataset type of a dataset file (every table in it is a [[dataset.<type>]]): the first
// one's type, or "" when the text is not a dataset file.
export function datasetRootOf(content) {
  const headers = tableHeaders(datasetLines(content));
  return headers.length && headers.every((header) => header.root) ? headers[0].root : "";
}

function isTable(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}

function syntaxErrorMessage(error) {
  const reason = String(error.message || "").split("\n")[0].replace(/^Invalid TOML document:\s*/, "");
  const hint = /^invalid value$/i.test(reason)
    ? ` ${t("(text values need quotes, like name = \"My dataset\")")}`
    : /escape/i.test(reason)
      ? ` ${t("(inside \"...\" a backslash starts an escape like \\t; for whitespace write sep = '\\s' in single quotes)")}`
      : "";
  return t("Line {line}, column {column}: {reason}{hint}", { line: error.line, column: error.column, reason: reason || t("not valid TOML"), hint });
}

const documentCache = new Map();
const documentCacheSize = 8;

// The whole dataset text as TOML. Syntax errors say where they are.
export function readDatasetDocument(content) {
  const text = contentWithoutByteOrderMark(content);
  if (documentCache.has(text)) return documentCache.get(text);
  let document;
  try {
    document = parseToml(text);
  } catch (error) {
    if (error instanceof TomlError) throw new Error(syntaxErrorMessage(error));
    throw error;
  }
  documentCache.set(text, document);
  if (documentCache.size > documentCacheSize) documentCache.delete(documentCache.keys().next().value);
  return document;
}

/**
 * The table of the one dataset in `content` ([[dataset.<root>]]).
 * @param {string} content
 * @param {string} root
 * @returns {Record<string, any>}
 */
export function datasetTable(content, root) {
  const group = readDatasetDocument(content).dataset?.[root];
  if (!Array.isArray(group) || !group.length) {
    throw new Error(t("A dataset starts with [[dataset.{root}]] (two brackets)", { root }));
  }
  if (group.length > 1) throw new Error(t("Only one [[dataset.{root}]] is expected here, found {count}", { root, count: group.length }));
  if (!isTable(group[0])) throw new Error(t("[[dataset.{root}]] must be a table", { root }));
  return group[0];
}

// The file line where the text of data = """ starts (1-based), or 0 if unknown.
function dataFirstLine(content) {
  const lines = datasetLines(content);
  const header = lines.findIndex((line) => datasetHeaderPattern.test(line));
  if (header < 0) return 0;
  for (let index = header + 1; index < lines.length; index += 1) {
    if (tableHeaderPattern.test(lines[index])) return 0;
    const match = lines[index].match(/^\s*data\s*=\s*("""|''')(.*)$/);
    if (match) return match[2] === "" ? index + 2 : index + 1;
  }
  return 0;
}

// The table text, its separator and where it starts in the file.
// sep "\s" (written '\s' in TOML) or " " splits on any run of spaces and tabs.
export function datasetDataBlock(content, root) {
  const table = datasetTable(content, root);
  const where = `[[dataset.${root}]]`;
  if (table.data === undefined) throw new Error(t("{where} is missing data = \"\"\" ... \"\"\"", { where }));
  if (typeof table.data !== "string") throw new Error(t("{where} data must be a multi-line text block: data = \"\"\" ... \"\"\"", { where }));
  if (table.sep !== undefined && typeof table.sep !== "string") {
    throw new Error(t("{where} sep must be text, like \"\\t\", \",\" or '\\s'", { where }));
  }
  return {
    text: table.data,
    sep: table.sep ? table.sep : "\\s",
    firstLine: dataFirstLine(content)
  };
}

// A text block for data = ...: """ as usual, ''' (taken literally) when the text has backslashes.
export function tomlTextBlock(value) {
  const text = String(value ?? "");
  if (!text.includes("\\") && !text.includes("\"\"\"")) return `"""\n${text}\n"""`;
  if (!text.includes("'''")) return `'''\n${text}\n'''`;
  return `"""\n${text.replace(/\\/g, "\\\\").replace(/"""/g, "\"\"\\\"")}\n"""`;
}
