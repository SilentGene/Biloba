import { datasetRootOf, datasetTable, tomlTextBlock } from "./toml.js";
import { datasetLines, splitDatasetRow } from "./table.js";
import { withDatasetData } from "./formModel.js";
import { editableTomlValue } from "./editing.js";
import { sheetSchema } from "./columnSchema.js";
import { t } from "../i18nCore.js";

// The data of one dataset as a table for the table editor, and back.
//
// A sheet: { root, sep, columns, rows, headNotes, tailNotes, base }
//   columns: the header cells; rows: { cells, notes?, source?, original? }.
//   notes: the comment and blank lines just above a row (they stay with it); headNotes: those
//   above the header; tailNotes: those after the last row.
//   source / original: the row's line as read and its cells then. A row whose cells are unchanged is
//   written back as that line, so editing one cell leaves every other line as it was.
//   base: { sep, columns, headerLine } as read.
// Sheets are never changed in place: every edit makes a new sheet (datasets/sheetEdits.js).

function isWhitespaceSep(sep) {
  return sep === "\\s" || sep === " ";
}

/**
 * The data table of one dataset's TOML.
 * @param {string} text
 */
export function sheetFromText(text) {
  const root = datasetRootOf(text);
  const schema = sheetSchema(root);
  if (!schema) throw new Error(t("This dataset type cannot be edited as a table"));
  const table = datasetTable(text, root);
  const sep = typeof table.sep === "string" && table.sep ? table.sep : "\\s";
  const lines = datasetLines(typeof table.data === "string" ? table.data : "");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  const headNotes = [];
  const rows = [];
  let columns = null;
  let headerLine = null;
  let notes = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      (columns ? notes : headNotes).push(line);
      continue;
    }
    const cells = splitDatasetRow(line, sep);
    if (!columns) {
      columns = cells;
      headerLine = line;
      continue;
    }
    rows.push({ cells, original: cells, source: line, ...(notes.length ? { notes } : {}) });
    notes = [];
  }
  if (!columns) columns = [...schema.starter];
  return { root, sep, columns, rows, headNotes, tailNotes: notes, base: { sep, columns, headerLine } };
}

/**
 * A new, empty sheet of a dataset type, with the type's usual columns.
 * @param {string} root
 */
export function emptySheet(root) {
  const schema = sheetSchema(root);
  if (!schema) throw new Error(t("This dataset type cannot be edited as a table"));
  return { root, sep: "\t", columns: [...schema.starter], rows: [], headNotes: [], tailNotes: [], base: { sep: "\t", columns: null, headerLine: null } };
}

function cleanCell(value) {
  return String(value ?? "").replace(/[\t\r\n]+/g, " ").trim();
}

function sameCells(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((cell, index) => cell === b[index]);
}

// Cells as written: cleaned, trailing empty cells left off.
function writtenCells(cells, width) {
  const out = Array.from({ length: width }, (_, index) => cleanCell(cells[index]));
  while (out.length > 1 && out[out.length - 1] === "") out.pop();
  return out;
}

export function rowIsEmpty(row) {
  return !row.cells.some((cell) => cleanCell(cell));
}

// The separator the data is written with: the one read, unless a cell would break it (a space with
// whitespace separators, an empty cell between others, the separator itself); then a tab.
export function sheetWriteSep(sheet) {
  const sep = sheet.sep;
  if (sep === "\t") return sep;
  const width = sheet.columns.length;
  const tables = [sheet.columns, ...sheet.rows.filter((row) => !rowIsEmpty(row)).map((row) => writtenCells(row.cells, width))];
  for (const cells of tables) {
    for (const [index, raw] of cells.entries()) {
      const cell = cleanCell(raw);
      if (isWhitespaceSep(sep)) {
        if (/\s/.test(cell) || (cell === "" && index < cells.length - 1)) return "\t";
      } else if (cell.includes(sep)) {
        return "\t";
      }
    }
  }
  return sep;
}

/**
 * The text of the data block, and on which of its lines (1-based, as parse.js counts them) each
 * row of the sheet is (0 for an empty row, which is left out).
 * @returns {{ body: string, sep: string, rowLines: number[] }}
 */
export function sheetDataBody(sheet) {
  const sep = sheetWriteSep(sheet);
  const joiner = isWhitespaceSep(sep) ? "\t" : sep;
  const reuse = sep === sheet.base.sep && sameCells(sheet.columns, sheet.base.columns);
  const width = sheet.columns.length;
  const lines = [...sheet.headNotes];
  lines.push(reuse && sheet.base.headerLine !== null ? sheet.base.headerLine : sheet.columns.map(cleanCell).join(joiner));
  const rowLines = [];
  for (const row of sheet.rows) {
    if (row.notes) lines.push(...row.notes);
    if (rowIsEmpty(row)) {
      rowLines.push(0);
      continue;
    }
    lines.push(reuse && row.source !== undefined && sameCells(row.cells, row.original)
      ? row.source
      : writtenCells(row.cells, width).join(joiner));
    rowLines.push(lines.length);
  }
  lines.push(...sheet.tailNotes);
  return { body: lines.join("\n"), sep, rowLines };
}

// `text` with the separator of its dataset set to `sep` (the sep line rewritten, or added above
// the data line).
export function withDatasetSep(text, sep) {
  const lines = datasetLines(text);
  const dataAt = lines.findIndex((line) => /^\s*data\s*=/.test(line));
  const line = `sep = ${editableTomlValue(sep)}`;
  for (let index = 0; index < (dataAt < 0 ? lines.length : dataAt); index += 1) {
    const match = lines[index].match(/^(\s*)sep\s*=/);
    if (match) {
      lines[index] = match[1] + line;
      return lines.join("\n");
    }
  }
  const at = dataAt < 0 ? lines.length : dataAt;
  return [...lines.slice(0, at), line, ...lines.slice(at)].join("\n");
}

/**
 * The dataset text with the sheet's data: `text` (the dataset as it was) is returned unchanged when
 * the data is the same; otherwise only the data block (and, when it has to change, the sep line)
 * is replaced.
 * @param {any} sheet
 * @param {string} text
 */
export function sheetToText(sheet, text) {
  const { body, sep } = sheetDataBody(sheet);
  if (sep === sheet.base.sep && sheet.base.columns) {
    const original = sheetFromText(text);
    if (original.root === sheet.root && sheetDataBody(original).body === body) return text;
  }
  const next = withDatasetData(text, body);
  return sep === sheet.base.sep ? next : withDatasetSep(next, sep);
}

/**
 * The TOML of a new dataset from a sheet.
 * @param {any} sheet
 * @param {string} name
 */
export function newDatasetText(sheet, name) {
  const { body, sep } = sheetDataBody({ ...sheet, sep: "\t", base: { sep: "\t", columns: null, headerLine: null } });
  return [`[[dataset.${sheet.root}]]`, `name = ${editableTomlValue(name)}`, `sep = ${editableTomlValue(sep)}`, `data = ${tomlTextBlock(body)}`].join("\n") + "\n";
}

// Whether two sheets hold the same data (as it would be written).
export function sheetsEqual(a, b) {
  return a === b || (sameCells(a.columns, b.columns) && sheetDataBody(a).body === sheetDataBody(b).body);
}
