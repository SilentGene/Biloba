import { datasetRootByType } from "./parse.js";
import { datasetLines, splitDatasetRow } from "./table.js";
import { datasetRootOf, datasetTable, tomlTextBlock } from "./toml.js";
import { t } from "../i18nCore.js";

// The data of one dataset's TOML as a table, for the data preview of the dataset editor.

/**
 * @param {string} text the TOML of exactly one dataset
 * @returns {{ root: string, sep: string, isText: boolean, data: string, lines: ({ comment: string } | { cells: string[] })[] }}
 *   `lines`: the table's lines, comments kept; the first { cells } is the header. For an MSA
 *   (`isText`) `data` is the aligned FASTA text instead.
 */
export function parseDatasetForm(text) {
  const root = datasetRootOf(text);
  if (!Object.values(datasetRootByType).includes(root)) throw new Error(t("The text is not a Biloba dataset"));
  const table = datasetTable(text, root);
  const sep = typeof table.sep === "string" && table.sep ? table.sep : "\\s";
  const isText = root === datasetRootByType.MSA;
  const data = typeof table.data === "string" ? table.data : "";
  const lines = [];
  if (!isText) {
    for (const raw of datasetLines(data)) {
      if (!raw.trim()) continue;
      lines.push(raw.trim().startsWith("#") ? { comment: raw.trim() } : { cells: splitDatasetRow(raw, sep) });
    }
  }
  return { root, sep, isText, data, lines };
}

const hexColor = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const colorWords = /colou?r|fill|background|border|palette/i;

// A CSS colour to preview for `value`, or "": any hex colour, and (when `hint` names a colour
// column) any CSS colour name.
export function previewColor(value, hint = "") {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (hexColor.test(text)) return text;
  if (colorWords.test(hint) && /^[a-z]+$/i.test(text) && typeof CSS !== "undefined" && CSS.supports?.("color", text)) return text;
  return "";
}

// "#rgb" / "#rrggbb" / "#rrggbbaa" as the "#rrggbb" an <input type="color"> takes, or "".
export function pickerColor(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  if (/^#[0-9a-f]{8}$/.test(text)) return text.slice(0, 7);
  if (/^#[0-9a-f]{3,4}$/.test(text)) return `#${[...text.slice(1, 4)].map((char) => char + char).join("")}`;
  return "";
}

// The text of the data table: comment lines as they are, cells joined by the separator (a tab when
// the separator is any run of whitespace).
export function dataBody(form) {
  if (form.isText) return form.data;
  const joiner = form.sep === "\\s" || form.sep === " " ? "\t" : form.sep;
  const clean = (value) => {
    const cell = String(value ?? "").replace(/[\t\r\n]+/g, " ");
    return joiner.length === 1 && joiner !== "\t" ? cell.split(joiner).join(" ") : cell;
  };
  return form.lines.map((line) => line.comment ?? line.cells.map(clean).join(joiner)).join("\n");
}

/**
 * `text` with the data of its one dataset replaced by `body`; everything else (settings, comments)
 * stays as it is.
 * @param {string} text
 * @param {string} body
 */
export function withDatasetData(text, body) {
  const lines = datasetLines(text);
  const start = lines.findIndex((line) => /^\s*data\s*=\s*("""|''')/.test(line));
  if (start < 0) throw new Error(t("The dataset has no data = \"\"\" ... \"\"\" block"));
  const delimiter = lines[start].match(/^\s*data\s*=\s*("""|''')/)[1];
  let end = -1;
  let from = lines[start].indexOf(delimiter) + 3;
  for (let at = start; at < lines.length && end < 0; at += 1) {
    const line = lines[at];
    let index = line.indexOf(delimiter, at === start ? from : 0);
    while (index >= 0) {
      let backslashes = 0;
      while (delimiter === "\"\"\"" && line[index - 1 - backslashes] === "\\") backslashes += 1;
      if (backslashes % 2 === 0) {
        end = at;
        from = index + 3;
        break;
      }
      index = line.indexOf(delimiter, index + 1);
    }
  }
  if (end < 0) throw new Error(t("The data block is not closed"));
  const prefix = lines[start].slice(0, lines[start].search(/\S/));
  const rest = lines[end].slice(from);
  return [...lines.slice(0, start), `${prefix}data = ${tomlTextBlock(body)}${rest}`, ...lines.slice(end + 1)].join("\n");
}
