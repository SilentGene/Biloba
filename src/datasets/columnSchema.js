import { branchLineStyles, leafLabelFontStyles } from "./parse.js";
import { symbolShapeOptions } from "../model/settings.js";
import { msg, t } from "../i18nCore.js";

// The data columns of each dataset type that the table editor knows: what kind of value a cell
// holds and which values datasets/parse.js accepts. One place for the table's dropdowns, color
// swatches and cell checks; tests/datasetSheet.test.js checks it against parse.js and the guide.
//
// kind: "id" | "text" | "number" | "color" | "enum" | "bool"
// For numbers: min / max (inclusive), above (exclusive lower bound), integer.
// values: the choices of an enum (accepts: other spellings of them); caseSensitive when parse.js compares them exactly.
// strict: parse.js refuses the dataset when the value is wrong (an error); otherwise a wrong value
// is ignored or read as missing (a warning).
// Matrix types (heatmap, bar, binary) take any further column as a data column of `valueKind`.

const bool = { kind: "bool", values: ["true", "false"] };
const color = { kind: "color" };
// Shown as a hollow square, like the border color pickers.
const borderColor = { kind: "color", outline: true };
const text = { kind: "text" };
const number = { kind: "number" };
const aboveZero = { kind: "number", above: 0 };
const zeroOrMore = { kind: "number", min: 0 };
const fontStyles = { kind: "enum", values: [...leafLabelFontStyles], caseSensitive: true };
const scopes = { kind: "enum", values: ["node", "clade"] };

const nodeId = { key: "id", kind: "id", required: true, strict: true };

function columns(list) {
  return list.map(([key, spec, extra]) => ({ key, ...spec, ...extra }));
}

export const sheetSchemas = {
  leaf_label: {
    tree: true,
    columns: [nodeId, ...columns([
      ["font_size", aboveZero, { strict: true }],
      ["font_style", fontStyles, { strict: true }],
      ["font_color", color],
      ["background_color", color],
      ["new_label", text]
    ])],
    starter: ["id", "font_size", "font_style", "font_color", "background_color", "new_label"]
  },
  node: {
    tree: true,
    columns: [nodeId, ...columns([
      ["node_size", aboveZero, { strict: true }],
      ["shape", { kind: "enum", values: symbolShapeOptions.map((option) => option.label) }, { strict: true }],
      ["fill", color],
      ["border_color", borderColor],
      ["border_width", zeroOrMore, { strict: true }],
      ["scope", scopes, { strict: true }],
      ["label_font_size", aboveZero, { strict: true }],
      ["label_color", color],
      ["label_font_style", fontStyles, { strict: true }],
      ["label_offset_x", number, { strict: true }],
      ["label_offset_y", number, { strict: true }]
    ])],
    starter: ["id", "node_size", "shape", "fill", "border_color", "border_width", "scope"]
  },
  branch: {
    tree: true,
    columns: [nodeId, ...columns([
      ["color", color],
      ["line_style", { kind: "enum", values: [...branchLineStyles] }, { strict: true }],
      ["width", aboveZero, { strict: true }],
      ["scope", scopes, { strict: true }],
      ["triangle_fill", color],
      ["triangle_border_color", borderColor],
      ["triangle_border_width", zeroOrMore, { strict: true }]
    ])],
    starter: ["id", "color", "line_style", "width", "scope"]
  },
  colored_range: {
    tree: true,
    columns: [nodeId, ...columns([
      ["range_label", text],
      ["scope", { kind: "enum", values: ["Label", "Clade", "Full"] }],
      ["color", color],
      ["fill_opacity", { kind: "number", min: 0, max: 1 }],
      ["border_opacity", { kind: "number", min: 0, max: 1 }],
      ["border_width", zeroOrMore],
      ["show_border", bool],
      ["border_color", borderColor],
      ["rounded_corner", bool],
      ["gradient", bool],
      ["show_label", bool],
      ["label_font_size", aboveZero],
      ["rotate_label", bool],
      ["label_offset_x", number],
      ["label_offset_y", number]
    ])],
    starter: ["id", "range_label", "color", "scope", "fill_opacity"]
  },
  colored_strip: {
    tree: true,
    columns: [nodeId, ...columns([
      ["strip_label", text],
      ["color", color],
      ["strip_style", { kind: "enum", values: ["box", "line", "square bracket", "extended square bracket", "curly bracket"] }],
      ["start_position", { kind: "enum", values: ["outside", "middle"] }],
      ["margin_left", number],
      ["show_labels", bool],
      ["label_font_size", aboveZero],
      ["label_color", color],
      ["label_color_auto", bool],
      ["label_position", { kind: "enum", values: ["inside", "outside"] }],
      ["label_rotation", number],
      ["label_offset_x", number],
      ["label_offset_y", number],
      ["strip_width", aboveZero],
      ["box_border_width", zeroOrMore],
      ["box_border_color", borderColor],
      ["line_width", zeroOrMore]
    ])],
    starter: ["id", "strip_label", "color"]
  },
  heatmap: {
    tree: true,
    matrix: true,
    columns: [nodeId],
    valueKind: { kind: "number" },
    starter: ["id", "column_1", "column_2"]
  },
  bar: {
    tree: true,
    matrix: true,
    columns: [nodeId],
    valueKind: { kind: "number" },
    starter: ["id", "column_1", "column_2"]
  },
  binary: {
    tree: true,
    matrix: true,
    columns: [nodeId],
    valueKind: { kind: "enum", values: ["1", "0", "-1"] },
    starter: ["id", "column_1", "column_2"]
  },
  gene_order: {
    tree: true,
    columns: [nodeId, ...columns([
      ["gene", text, { required: true, strict: true }],
      ["start", number, { required: true, strict: true }],
      ["end", number, { required: true, strict: true }],
      ["strand", { kind: "enum", values: ["forward", "reverse"], accepts: ["1", "-1", "+1", "+", "-"] }, { required: true, strict: true }],
      ["direction", { kind: "enum", values: ["1", "-1"], accepts: ["+1"] }, { strict: true }],
      ["color", color]
    ])],
    starter: ["id", "gene", "start", "end", "strand", "direction"]
  },
  timescale: {
    tree: false,
    columns: [
      { key: "id", kind: "text", required: true, strict: true },
      ...columns([
        ["start", number, { required: true, strict: true }],
        ["end", number, { required: true, strict: true }],
        ["color", color],
        ["short_label", text],
        ["level", { kind: "number", min: 1, integer: true }, { strict: true }]
      ])
    ],
    starter: ["id", "start", "end", "color", "short_label", "level"]
  }
};

// The types the table editor opens (an alignment is FASTA text, not a table).
export const sheetTypeOrder = ["leaf_label", "node", "branch", "colored_range", "colored_strip", "heatmap", "bar", "binary", "gene_order", "timescale"];

export function sheetSchema(root) {
  return sheetSchemas[root] || null;
}

/**
 * What the table knows about a column: its spec, or null for a column this type does not read.
 * The id column is matched in any case, as parse.js does.
 * @param {string} root
 * @param {string} name
 */
export function sheetColumn(root, name) {
  const schema = sheetSchemas[root];
  if (!schema) return null;
  const key = String(name ?? "").trim();
  if (key.toLowerCase() === "id") return schema.columns[0];
  const known = schema.columns.find((column) => column.key === key);
  if (known) return known;
  if (schema.matrix && key) return { key, ...schema.valueKind, data: true };
  return null;
}

// Optional columns of a style type not yet in the table, for "Add column".
export function missingSheetColumns(root, names) {
  const schema = sheetSchemas[root];
  if (!schema || schema.matrix) return [];
  const present = new Set(names.map((name) => String(name).trim()));
  return schema.columns.filter((column) => column.kind !== "id" && !present.has(column.key)).map((column) => column.key);
}

const hexColor = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function isSheetColor(value) {
  const textValue = String(value ?? "").trim();
  if (hexColor.test(textValue)) return true;
  if (!/^[a-z]+$/i.test(textValue) && !/^(?:rgb|hsl)a?\(/i.test(textValue)) return false;
  if (typeof CSS !== "undefined" && CSS.supports) return CSS.supports("color", textValue);
  return /^[a-z]+$/i.test(textValue);
}

const numberMessages = {
  above: msg("{key} \"{value}\" for {id} must be a number above 0"),
  min0: msg("{key} \"{value}\" for {id} must be a number, 0 or more"),
  plain: msg("{key} \"{value}\" for {id} must be a number"),
  whole: msg("{key} \"{value}\" for {id} must be a whole number, 1 or more"),
  range: msg("{key} \"{value}\" for {id} must be a number from {min} to {max}")
};

/**
 * What is wrong with one cell, or null. level "error": the dataset cannot be applied (parse.js
 * refuses it); "warning": the value is ignored or read as missing.
 * @param {string} root
 * @param {string} columnName
 * @param {string} value
 * @param {string} id the row's id, for the message
 * @returns {{ level: "error" | "warning", message: string } | null}
 */
export function sheetCellIssue(root, columnName, value, id = "") {
  const column = sheetColumn(root, columnName);
  const cell = String(value ?? "").trim();
  if (!column) return null;
  if (!cell) {
    if (column.kind === "id") return null;
    if (column.required && column.kind === "number") return { level: "error", message: t("{key} \"{value}\" for {id} must be a number", { key: column.key, value: "", id }) };
    if (column.required) return { level: "error", message: t("the {key} of {id} is empty", { key: column.key, id }) };
    return null;
  }
  const level = column.strict ? "error" : "warning";
  const values = { key: column.key, value: cell, id };
  if (column.kind === "number") {
    const numeric = Number(cell);
    if (column.data) {
      return Number.isFinite(numeric) || /^(?:na|nan|-)$/i.test(cell) ? null : { level: "warning", message: t("{key} \"{value}\" for {id} must be a number", values) };
    }
    if (!Number.isFinite(numeric)) return { level, message: t(column.integer ? numberMessages.whole : numberMessages.plain, values) };
    if (column.integer && (!Number.isInteger(numeric) || numeric < (column.min ?? -Infinity))) return { level, message: t(numberMessages.whole, values) };
    if (column.above !== undefined && !(numeric > column.above)) return { level, message: t(numberMessages.above, values) };
    if (column.max !== undefined && (numeric < column.min || numeric > column.max)) return { level, message: t(numberMessages.range, { ...values, min: column.min, max: column.max }) };
    if (column.min !== undefined && numeric < column.min) return { level, message: t(numberMessages.min0, values) };
    return null;
  }
  if (column.kind === "enum" || column.kind === "bool") {
    const choices = column.kind === "bool" ? ["true", "false", "yes", "no", "1", "0", "y", "n"] : [...column.values, ...(column.accepts || [])];
    const found = column.caseSensitive ? choices.includes(cell) : choices.some((choice) => choice.toLowerCase() === cell.toLowerCase());
    if (found) return null;
    if (column.data) return Number.isFinite(Number(cell)) ? null : { level: "warning", message: t("{key} \"{value}\" for {id} must be a number", values) };
    return { level, message: t("{key} \"{value}\" for {id} must be one of {choices}", { ...values, choices: column.values.join(", ") }) };
  }
  if (column.kind === "color" && !isSheetColor(cell)) {
    return { level: "warning", message: t("{key} \"{value}\" for {id} is not a color", values) };
  }
  return null;
}
