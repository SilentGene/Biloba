import { sheetColumn } from "../../datasets/columnSchema.js";

// Geometry of the table editor's grid: fixed row height, column widths by what a column holds,
// and which rows and columns are in view. Plain functions, so they can be tested without a DOM.

export const sheetRowHeight = 26;
export const sheetHeaderHeight = 30;
export const sheetRowNumberWidth = 52;
export const sheetMinColumnWidth = 48;

export function defaultColumnWidth(root, name) {
  const column = sheetColumn(root, name);
  if (!column) return 120;
  if (column.kind === "id") return 180;
  if (column.data) return 84;
  if (column.kind === "color") return 112;
  if (column.kind === "number") return 96;
  if (column.kind === "bool") return 84;
  if (column.kind === "enum") return 120;
  return 150;
}

// Left edge of every column (and, last, the total width), after the row numbers.
export function columnOffsets(widths) {
  const offsets = [sheetRowNumberWidth];
  for (const width of widths) offsets.push(offsets[offsets.length - 1] + width);
  return offsets;
}

// The first and last column (by index) that show in [scrollLeft, scrollLeft + width], plus a few
// either side. Column 0 is always drawn (it stays at the left).
export function visibleColumns(offsets, scrollLeft, width, overscan = 2) {
  const count = offsets.length - 1;
  if (!count) return { first: 0, last: -1 };
  let first = 0;
  while (first < count - 1 && offsets[first + 1] <= scrollLeft + sheetRowNumberWidth) first += 1;
  let last = first;
  while (last < count - 1 && offsets[last + 1] < scrollLeft + width) last += 1;
  return { first: Math.max(0, first - overscan), last: Math.min(count - 1, last + overscan) };
}

export function visibleRows(scrollTop, height, count, overscan = 6) {
  const first = Math.max(0, Math.floor(scrollTop / sheetRowHeight) - overscan);
  const last = Math.min(count - 1, Math.ceil((scrollTop + height) / sheetRowHeight) + overscan);
  return { first, last };
}

export function normalizeRange(anchor, focus) {
  return {
    top: Math.min(anchor.row, focus.row),
    bottom: Math.max(anchor.row, focus.row),
    left: Math.min(anchor.column, focus.column),
    right: Math.max(anchor.column, focus.column)
  };
}

export function clampCell(cell, rows, columns) {
  return {
    row: Math.max(0, Math.min(rows - 1, cell.row)),
    column: Math.max(0, Math.min(columns - 1, cell.column))
  };
}

// The scroll position that brings a cell into view, given the frozen row numbers and first column
// at the left and the header at the top.
export function scrollToShow({ row, column }, { scrollTop, scrollLeft, width, height }, offsets) {
  let top = scrollTop;
  const cellTop = row * sheetRowHeight;
  const bodyHeight = height - sheetHeaderHeight;
  if (cellTop < top) top = cellTop;
  else if (cellTop + sheetRowHeight > top + bodyHeight) top = cellTop + sheetRowHeight - bodyHeight;
  let left = scrollLeft;
  if (column > 0) {
    const frozen = offsets[1];
    const cellLeft = offsets[column];
    const cellRight = offsets[column + 1];
    if (cellLeft - left < frozen) left = cellLeft - frozen;
    else if (cellRight - left > width) left = cellRight - width;
  }
  return { top: Math.max(0, top), left: Math.max(0, left) };
}
