import { parseToml as parseTomlText } from "../utils/parseToml.js";
import { datasetConfigSections, datasetRootByType, describeDataset, isBilobaDataset } from "./parse.js";
import { tomlTextBlock } from "./toml.js";
import { alignedFastaText } from "./msa.js";
import { contentWithoutByteOrderMark } from "./table.js";
import { datasetMatchSummary, styleDatasetTypes } from "./effects.js";
import { t } from "../i18nCore.js";

const nodeNameKeys = ["labelFontSize", "labelColor", "labelFontStyle", "labelOffsetX", "labelOffsetY"];
const triangleKeys = ["triangleFill", "triangleBorderColor", "triangleBorderWidth"];

export function editableTomlValue(value) {
  if (Array.isArray(value)) return `[${value.map(editableTomlValue).join(", ")}]`;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") {
    // An inline table, e.g. custom_colors = { A = "#80a0f0", C = "#f08080" }.
    const entries = Object.entries(value).filter(([, item]) => item !== undefined && item !== null);
    if (!entries.length) return "{}";
    const key = (name) => /^[A-Za-z0-9_-]+$/.test(name) ? name : JSON.stringify(name);
    return `{ ${entries.map(([name, item]) => `${key(name)} = ${editableTomlValue(item)}`).join(", ")} }`;
  }
  return JSON.stringify(String(value ?? ""));
}

export function editableDatasetCell(value) {
  if (value === undefined || value === null) return "";
  return String(value).replace(/[\t\r\n]+/g, " ");
}

// The settings of a dataset as key = value lines for its [[dataset.<root>]] table: name first,
// then each section's keys (general, then the type's sections in order).
export function editableConfigLines(root, config = {}) {
  const sectionOrder = ["general", ...Object.keys(datasetConfigSections[root] || {})];
  const sections = [...sectionOrder, ...Object.keys(config).filter((section) => !sectionOrder.includes(section))];
  const values = new Map();
  for (const section of sections) {
    const entries = config[section];
    if (!entries || typeof entries !== "object" || section === "data") continue;
    for (const [key, value] of Object.entries(entries)) {
      if (value === undefined || ["sep", "data", "enabled"].includes(key)) continue;
      if (!values.has(key)) values.set(key, value);
    }
  }
  const name = values.get("name");
  values.delete("name");
  return [`name = ${editableTomlValue(name ?? "")}`, ...[...values].map(([key, value]) => `${key} = ${editableTomlValue(value)}`)];
}

export function datasetRowsForEditor(dataset, rowsOverride) {
  return Array.isArray(rowsOverride) ? rowsOverride : dataset.rows || [];
}

export function datasetEditableText(dataset, rowsOverride) {
  if (rowsOverride === undefined && dataset.sourceContent) return dataset.sourceContent;
  const root = datasetRootByType[dataset.type];
  if (!root) return String(dataset.rawContent || "");
  const rows = datasetRowsForEditor(dataset, rowsOverride);
  const config = {
    ...(dataset.config || {}),
    general: {
      ...(dataset.config?.general || {}),
      name: String(dataset.config?.general?.name || dataset.name || "").trim()
    }
  };
  if (dataset.type === "MSA") {
    return [`[[dataset.${root}]]`, ...editableConfigLines(root, config), `data = ${tomlTextBlock(alignedFastaText(rows))}`].join("\n") + "\n";
  }
  let headers = [];
  let values = [];
  if (dataset.type === "LEAF_LABEL") {
    headers = ["id", "font_size", "font_style", "font_color", "background_color", "new_label"];
    values = rows.map((row) => [row.id || row.tipNode, row.fontSize, row.fontStyle, row.fontColor, row.backgroundColor, row.newLabel]);
  } else if (dataset.type === "NODE") {
    headers = ["id", "node_size", "shape", "fill", "border_color", "border_width", "scope"];
    values = rows.map((row) => [row.id || row.tipNode, row.size, row.shape, row.fillColor, row.borderColor, row.borderWidth, row.scope]);
    // The label_* columns (the look of a node's name) only when a row uses them.
    if (rows.some((row) => nodeNameKeys.some((key) => row[key] !== undefined))) {
      headers = [...headers, "label_font_size", "label_color", "label_font_style", "label_offset_x", "label_offset_y"];
      values = values.map((cells, index) => [...cells, ...nodeNameKeys.map((key) => rows[index][key])]);
    }
  } else if (dataset.type === "BRANCH") {
    headers = ["id", "color", "line_style", "width", "scope"];
    values = rows.map((row) => [row.id, row.color, row.lineStyle, row.width, row.scope]);
    // The triangle_* columns (a collapsed clade's triangle) only when a row uses them.
    if (rows.some((row) => triangleKeys.some((key) => row[key] !== undefined))) {
      headers = [...headers, "triangle_fill", "triangle_border_color", "triangle_border_width"];
      values = values.map((cells, index) => [...cells, ...triangleKeys.map((key) => rows[index][key])]);
    }
  } else if (dataset.type === "COLORED_RANGE") {
    headers = ["id", "range_label", "rounded_corner", "gradient", "scope", "color", "fill_opacity", "border_opacity", "border_width", "show_border", "border_color", "show_label", "label_font_size", "rotate_label"];
    values = rows.map((row) => [row.id, row.label, row.roundedCorner, row.gradient, row.rangeScope, row.color, row.fillOpacity, row.borderOpacity, row.borderWidth, row.showBorder, row.borderColor, row.showLabel, row.labelFontSize, row.edgeAlignedLabel]);
    // The label_offset_* columns only when a row uses them.
    if (rows.some((row) => row.labelOffsetX !== undefined || row.labelOffsetY !== undefined)) {
      headers = [...headers, "label_offset_x", "label_offset_y"];
      values = values.map((cells, index) => [...cells, rows[index].labelOffsetX, rows[index].labelOffsetY]);
    }
  } else if (["HEATMAP", "BAR", "BINARY"].includes(dataset.type)) {
    headers = ["id", ...(dataset.columns || [])];
    values = rows.map((row) => [row.id, ...(dataset.columns || []).map((column) => row.values?.[column])]);
  } else if (dataset.type === "GENE_ORDER") {
    // The optional columns only when a row uses them.
    const optional = ["direction", "color"].filter((key) => rows.some((row) => row[key] !== undefined));
    headers = ["id", "gene", "start", "end", "strand", ...optional];
    values = rows.map((row) => [row.id, row.gene, row.start, row.end, row.strand < 0 ? "reverse" : "forward", ...optional.map((key) => row[key])]);
  } else if (dataset.type === "TIMESCALE") {
    headers = ["id", "start", "end", "color", "short_label", "level"];
    values = rows.map((row) => [row.id, row.start, row.end, row.color, row.shortLabel, row.level]);
  } else if (dataset.type === "COLORED_STRIP") {
    headers = ["id", "strip_label", "color", "strip_style", "start_position", "margin_left", "show_labels", "label_font_size", "label_color", "label_color_auto", "label_position", "label_rotation", "label_offset_x", "label_offset_y", "strip_width", "box_border_width", "box_border_color", "line_width"];
    values = rows.map((row) => {
      const config = row.config || {};
      return [row.id, row.label, row.color, config.general?.strip_style, config.general?.start_position, config.general?.margin_left, config.label?.show_labels, config.label?.label_font_size, config.label?.label_color, config.label?.label_color_auto, config.label?.label_position, config.label?.label_rotation, config.label?.label_offset_x, config.label?.label_offset_y, config.strip?.strip_width ?? config.strip?.box_width, config.strip?.box_border_width, config.strip?.box_border_color, config.strip?.line_width];
    });
  }
  const table = [headers.join("\t"), ...values.map((row) => row.map(editableDatasetCell).join("\t"))].join("\n");
  return [`[[dataset.${root}]]`, ...editableConfigLines(root, config), `sep = "\\t"`, `data = ${tomlTextBlock(table)}`].join("\n") + "\n";
}

/**
 * A dataset after its TOML text was edited (the Dataset source editor, automation): the text is
 * checked and read again, the dataset keeps its id and whether it is shown. Throws when the text
 * is not a Biloba dataset, changes its type, or styles the tree while no tree is open.
 * @param {any} current The dataset as it is.
 * @param {string} text The new text: one [[dataset.<type>]] table.
 * @param {any} tree The shown tree, for counting matched rows (null when none is open).
 * @returns {{ dataset: any, match: { total: number, matched: number, unmatched: number, unmatchedRows: any[] } | null }}
 */
export function datasetWithEditedText(current, text, tree) {
  parseTomlText(text);
  if (!isBilobaDataset(text)) throw new Error(t("The text does not contain a supported Biloba Dataset TOML section"));
  const info = describeDataset(text);
  if (info.type !== current.type) throw new Error(t("Dataset type cannot be changed from {from} to {to}", { from: current.type, to: info.type }));
  const stylesTree = styleDatasetTypes.includes(info.type);
  if (stylesTree && !tree) throw new Error(t("Open a tree before applying a {type} dataset", { type: info.type }));
  const match = stylesTree ? datasetMatchSummary(info, tree) : null;
  const dataset = {
    ...current,
    ...info,
    id: current.id,
    name: info.name || current.name,
    enabled: current.enabled,
    sourceContent: contentWithoutByteOrderMark(text),
    matched: match?.matched ?? info.items,
    skipped: match?.unmatched ?? 0
  };
  if (info.type !== "COLORED_RANGE") delete dataset.manualColoredRanges;
  if (info.type !== "COLORED_STRIP") delete dataset.manualColoredStrips;
  return { dataset, match };
}
