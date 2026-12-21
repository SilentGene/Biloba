// Cells on the clipboard as spreadsheets put them there: rows on lines, cells separated by tabs, a
// cell in double quotes when it holds a tab, a line break or a quote (a quote inside written
// twice). Dataset cells are single-line, so tabs and line breaks inside a cell become spaces.

/**
 * @param {string} text
 * @returns {string[][]}
 */
export function parseClipboardCells(text) {
  const input = String(text ?? "").replace(/\r\n?/g, "\n");
  const rows = [[]];
  let cell = "";
  let quoted = false;
  let atCellStart = true;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === "\"") {
        if (input[index + 1] === "\"") {
          cell += "\"";
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char === "\t" || char === "\n" ? " " : char;
      }
      continue;
    }
    if (char === "\"" && atCellStart) {
      quoted = true;
      atCellStart = false;
      continue;
    }
    if (char === "\t" || char === "\n") {
      rows[rows.length - 1].push(cell);
      cell = "";
      atCellStart = true;
      if (char === "\n") rows.push([]);
      continue;
    }
    cell += char;
    atCellStart = false;
  }
  rows[rows.length - 1].push(cell);
  // A copied range ends with a line break: no empty row after it.
  if (input.endsWith("\n")) rows.pop();
  return rows.map((cells) => cells.map((value) => value.trim()));
}

function quoteCell(value) {
  const cell = String(value ?? "");
  return /["\t\n\r]/.test(cell) ? `"${cell.replace(/"/g, "\"\"")}"` : cell;
}

/**
 * @param {string[][]} rows
 * @returns {string}
 */
export function formatClipboardCells(rows) {
  return rows.map((cells) => cells.map(quoteCell).join("\t")).join("\n");
}
