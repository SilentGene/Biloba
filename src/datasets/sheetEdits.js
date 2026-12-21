import { DS_SCALE_CATEGORY10_COLORS } from "../utils/color.js";
import { sheetColumn, sheetSchema } from "./columnSchema.js";
import { rowIsEmpty } from "./sheetModel.js";

// Edits of a table-editor sheet (datasets/sheetModel.js). Every function returns a new sheet and
// leaves the one it was given as it was; rows that do not change stay the same objects.
// A range is { top, left, bottom, right }, inclusive, in row and column indexes.

export function idColumnIndex(sheet) {
  return sheet.columns.findIndex((name) => String(name).trim().toLowerCase() === "id");
}

/**
 * The sheet with cells set: updates is a list of { row, column, value }; rows past the end are
 * added.
 */
export function withCells(sheet, updates) {
  if (!updates.length) return sheet;
  const rows = [...sheet.rows];
  // Each changed row is copied once, however many of its cells change.
  const copied = new Set();
  for (const { row, column, value } of updates) {
    if ((rows[row]?.cells[column] ?? "") === value) continue;
    while (rows.length <= row) rows.push({ cells: [] });
    if (!copied.has(row)) {
      rows[row] = { ...rows[row], cells: [...rows[row].cells] };
      copied.add(row);
    }
    const cells = rows[row].cells;
    while (cells.length <= column) cells.push("");
    cells[column] = value;
  }
  return copied.size ? { ...sheet, rows } : sheet;
}

export function setCell(sheet, row, column, value) {
  return withCells(sheet, [{ row, column, value }]);
}

export function cellValue(sheet, row, column) {
  return sheet.rows[row]?.cells[column] ?? "";
}

export function rangeCells(sheet, range) {
  const block = [];
  for (let row = range.top; row <= range.bottom; row += 1) {
    const cells = [];
    for (let column = range.left; column <= range.right; column += 1) cells.push(cellValue(sheet, row, column));
    block.push(cells);
  }
  return block;
}

export function clearRange(sheet, range) {
  const updates = [];
  for (let row = range.top; row <= Math.min(range.bottom, sheet.rows.length - 1); row += 1) {
    for (let column = range.left; column <= range.right; column += 1) {
      if (cellValue(sheet, row, column) !== "") updates.push({ row, column, value: "" });
    }
  }
  return withCells(sheet, updates);
}

export function uniqueColumnName(sheet, base) {
  const taken = new Set(sheet.columns.map((name) => String(name).trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let number = 2;
  while (taken.has(`${base}_${number}`.toLowerCase())) number += 1;
  return `${base}_${number}`;
}

function nextDataColumnName(sheet) {
  let number = sheet.columns.length;
  while (sheet.columns.some((name) => name.toLowerCase() === `column_${number}`)) number += 1;
  return `column_${number}`;
}

export function addColumn(sheet, name) {
  const column = name ? uniqueColumnName(sheet, name) : nextDataColumnName(sheet);
  return { ...sheet, columns: [...sheet.columns, column] };
}

export function renameColumn(sheet, index, name) {
  const value = String(name ?? "").trim();
  if (!value || index === idColumnIndex(sheet) || sheet.columns[index] === value) return sheet;
  if (sheet.columns.some((column, at) => at !== index && column.toLowerCase() === value.toLowerCase())) return sheet;
  return { ...sheet, columns: sheet.columns.map((column, at) => at === index ? value : column) };
}

// Deletes columns left..right, except the id column.
export function deleteColumns(sheet, left, right) {
  const id = idColumnIndex(sheet);
  const gone = new Set();
  for (let index = left; index <= right; index += 1) if (index !== id && index < sheet.columns.length) gone.add(index);
  if (!gone.size) return sheet;
  const keep = (_, index) => !gone.has(index);
  return {
    ...sheet,
    columns: sheet.columns.filter(keep),
    rows: sheet.rows.map((row) => row.cells.length > Math.min(...gone) ? { ...row, cells: row.cells.filter(keep) } : row)
  };
}

export function insertRows(sheet, at, count = 1) {
  const rows = [...sheet.rows];
  while (rows.length < at) rows.push({ cells: [] });
  rows.splice(at, 0, ...Array.from({ length: count }, () => ({ cells: [] })));
  return { ...sheet, rows };
}

// Deletes rows top..bottom; their comment lines go to the next row that stays.
export function deleteRows(sheet, top, bottom) {
  const last = Math.min(bottom, sheet.rows.length - 1);
  if (top > last) return sheet;
  const notes = sheet.rows.slice(top, last + 1).flatMap((row) => row.notes || []);
  const rows = [...sheet.rows.slice(0, top), ...sheet.rows.slice(last + 1)];
  if (!notes.length) return { ...sheet, rows };
  if (top < rows.length) {
    rows[top] = { ...rows[top], notes: [...notes, ...(rows[top].notes || [])] };
    return { ...sheet, rows };
  }
  return { ...sheet, rows, tailNotes: [...notes, ...sheet.tailNotes] };
}

function isHeaderCell(sheet, name) {
  const key = String(name).trim();
  if (!key) return true;
  if (key.toLowerCase() === "id") return true;
  if (sheet.columns.some((column) => column === key)) return true;
  const schema = sheetSchema(sheet.root);
  return Boolean(schema && !schema.matrix && sheetColumn(sheet.root, key));
}

// Whether the first row of pasted cells names columns: it has an id cell, or every cell is a
// column name of the table or of its type.
export function looksLikeHeader(sheet, cells) {
  const names = cells.map((cell) => String(cell).trim()).filter(Boolean);
  if (names.length < 2) return false;
  if (names.some((name) => name.toLowerCase() === "id")) return true;
  return names.every((name) => isHeaderCell(sheet, name));
}

/**
 * Pastes a block of cells with its top-left cell at (top, left). When the block starts with a
 * header row (looksLikeHeader), its columns are matched by name, in any order, and the rows go to
 * the matching columns from row `top`; names the table lacks become new columns. Without a header,
 * cells past the last column become new columns of a heatmap, bar or binary table and are left
 * out of other types (clipped).
 * @returns {{ sheet: any, rows: number, columns: number, addedColumns: string[], unknownColumns: string[], clipped: number, range: any }}
 */
export function pasteCells(sheet, top, left, block) {
  if (!block.length) return { sheet, rows: 0, columns: 0, addedColumns: [], unknownColumns: [], clipped: 0, range: null };
  const schema = sheetSchema(sheet.root);
  let next = sheet;
  const addedColumns = [];
  const unknownColumns = [];
  let targets;
  let rows = block;
  if (looksLikeHeader(sheet, block[0])) {
    rows = block.slice(1);
    targets = block[0].map((raw) => {
      const name = String(raw).trim();
      if (!name) return -1;
      let index = next.columns.findIndex((column) => name.toLowerCase() === "id" ? column.toLowerCase() === "id" : column === name);
      if (index < 0) {
        next = { ...next, columns: [...next.columns, name] };
        index = next.columns.length - 1;
        addedColumns.push(name);
        if (!sheetColumn(sheet.root, name)) unknownColumns.push(name);
      }
      return index;
    });
    top = Math.max(0, top);
  } else {
    const width = Math.max(...block.map((cells) => cells.length));
    targets = Array.from({ length: width }, (_, offset) => left + offset);
  }
  let clipped = 0;
  if (targets.some((index) => index >= next.columns.length)) {
    if (schema?.matrix) {
      while (targets.some((index) => index >= next.columns.length)) {
        const name = nextDataColumnName(next);
        next = { ...next, columns: [...next.columns, name] };
        addedColumns.push(name);
      }
    } else {
      clipped = targets.filter((index) => index >= next.columns.length).length;
    }
  }
  const updates = [];
  rows.forEach((cells, offset) => {
    cells.forEach((value, at) => {
      const column = targets[at];
      if (column === undefined || column < 0 || column >= next.columns.length) return;
      updates.push({ row: top + offset, column, value });
    });
  });
  next = withCells(next, updates);
  if (updates.length === 0 && !addedColumns.length) next = sheet;
  const used = targets.filter((index) => index >= 0 && index < next.columns.length);
  const range = used.length && rows.length
    ? { top, bottom: top + rows.length - 1, left: Math.min(...used), right: Math.max(...used) }
    : null;
  return { sheet: next, rows: rows.length, columns: used.length, addedColumns, unknownColumns, clipped, range };
}

/**
 * Fills `target` (a range that contains `source`) by repeating the cells of `source`, as dragging a
 * spreadsheet's fill handle does.
 */
export function fillRange(sheet, source, target) {
  const height = source.bottom - source.top + 1;
  const width = source.right - source.left + 1;
  const mod = (value, size) => ((value % size) + size) % size;
  const updates = [];
  for (let row = target.top; row <= target.bottom; row += 1) {
    for (let column = target.left; column <= target.right; column += 1) {
      if (row >= source.top && row <= source.bottom && column >= source.left && column <= source.right) continue;
      const value = cellValue(sheet, source.top + mod(row - source.top, height), source.left + mod(column - source.left, width));
      updates.push({ row, column, value });
    }
  }
  return withCells(sheet, updates);
}

// Ctrl+D: the top row of the range copied into the rows below it; a one-row range takes the row
// above it.
export function fillDown(sheet, range) {
  if (range.bottom === range.top) {
    if (range.top === 0) return sheet;
    return fillRange(sheet, { ...range, top: range.top - 1, bottom: range.top - 1 }, { ...range, top: range.top - 1 });
  }
  return fillRange(sheet, { ...range, bottom: range.top }, range);
}

/**
 * The last row a double-click on the fill handle of (row, column) fills to: as far down as the
 * column beside it (left, else right) has values; when neither has, the last row with any value.
 * Returns `row` when there is nothing to fill.
 */
export function autoFillBottom(sheet, row, column) {
  const filled = (at, index) => index >= 0 && index < sheet.columns.length && cellValue(sheet, at, index).trim() !== "";
  for (const neighbour of [column - 1, column + 1]) {
    if (!filled(row + 1, neighbour)) continue;
    let bottom = row + 1;
    while (filled(bottom + 1, neighbour)) bottom += 1;
    return bottom;
  }
  let last = sheet.rows.length - 1;
  while (last > row && rowIsEmpty(sheet.rows[last])) last -= 1;
  return last;
}

// Category colors: the color picker's preset (without black and white) or a color-blind-safe set
// (Okabe and Ito); past their end, hues a golden angle apart.
export const categoryPalettes = {
  preset: DS_SCALE_CATEGORY10_COLORS.slice(2),
  colorBlind: ["#E69F00", "#56B4E9", "#009E73", "#F0E442", "#0072B2", "#D55E00", "#CC79A7", "#000000"]
};

function hslHex(hue, saturation, lightness) {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function paletteColor(palette, index) {
  if (index < palette.length) return palette[index];
  const extra = index - palette.length;
  return hslHex((extra * 137.508) % 360, 0.62, extra % 2 ? 0.43 : 0.57);
}

/**
 * Colors by value: every distinct value of groupColumn gets a color, written into colorColumn.
 * Unless `replace`, only empty color cells are filled and a group keeps a color it already has.
 * @returns {{ sheet: any, count: number, groups: number }}
 */
export function colorByValue(sheet, { groupColumn, colorColumn, palette = categoryPalettes.preset, replace = false }) {
  const known = new Map();
  const used = new Set();
  if (!replace) {
    for (const row of sheet.rows) {
      const group = String(row.cells[groupColumn] ?? "").trim();
      const color = String(row.cells[colorColumn] ?? "").trim();
      if (!group || !color) continue;
      if (!known.has(group)) known.set(group, color);
      used.add(color.toLowerCase());
    }
  }
  let next = 0;
  const colorFor = (group) => {
    if (!known.has(group)) {
      let color;
      do color = paletteColor(palette, next++);
      while (used.has(color.toLowerCase()));
      used.add(color.toLowerCase());
      known.set(group, color);
    }
    return known.get(group);
  };
  const updates = [];
  sheet.rows.forEach((row, index) => {
    const group = String(row.cells[groupColumn] ?? "").trim();
    if (!group) return;
    if (!replace && String(row.cells[colorColumn] ?? "").trim()) return;
    updates.push({ row: index, column: colorColumn, value: colorFor(group) });
  });
  const groups = new Set(sheet.rows.map((row) => String(row.cells[groupColumn] ?? "").trim()).filter(Boolean)).size;
  return { sheet: withCells(sheet, updates), count: updates.length, groups };
}

/**
 * Sets the color of every other row whose groupColumn holds the same value as `row`.
 */
export function colorGroup(sheet, row, groupColumn, colorColumn, color) {
  const group = String(sheet.rows[row]?.cells[groupColumn] ?? "").trim();
  const updates = [{ row, column: colorColumn, value: color }];
  if (group) {
    sheet.rows.forEach((other, index) => {
      if (index !== row && String(other.cells[groupColumn] ?? "").trim() === group) updates.push({ row: index, column: colorColumn, value: color });
    });
  }
  return withCells(sheet, updates);
}

/**
 * A row for each tip not yet named in the id column, in the order given (the tree's); empty rows
 * at the end are used first.
 * @param {any} sheet
 * @param {string[]} tipNames
 * @returns {{ sheet: any, count: number }}
 */
export function addTipRows(sheet, tipNames) {
  const id = idColumnIndex(sheet);
  if (id < 0) return { sheet, count: 0 };
  const present = new Set(sheet.rows.map((row) => String(row.cells[id] ?? "").trim()).filter(Boolean));
  const missing = [...new Set(tipNames)].filter((name) => name && !present.has(name));
  if (!missing.length) return { sheet, count: 0 };
  let start = sheet.rows.length;
  while (start > 0 && rowIsEmpty(sheet.rows[start - 1])) start -= 1;
  const updates = missing.map((name, offset) => ({ row: start + offset, column: id, value: name }));
  return { sheet: withCells(sheet, updates), count: missing.length };
}
