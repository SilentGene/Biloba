import { barColorPalette, binaryColorPalette, parseDatasetBoolean } from "./config.js";
import { contentWithoutByteOrderMark, datasetLines, readDatasetTable } from "./table.js";
import { datasetDataBlock, datasetRootOf, datasetTable, splitDatasetDocuments } from "./toml.js";
import { symbolShapeOptions } from "../model/settings.js";
import { msaAlignmentLength, parseAlignedFasta } from "./msa.js";
import { geneColor, readGeneDirection, readGeneStrand } from "./geneOrder.js";
import { msg, t } from "../i18nCore.js";

export const leafLabelTomlRoot = "leaf_label";

export const leafLabelFontStyles = new Set(["Normal", "Bold", "Italic", "Bold-Italic"]);

export const nodeTomlRoot = "node";

export const branchTomlRoot = "branch";

export const branchLineStyles = new Set(["solid", "dashed", "dotted"]);

export const coloredRangeTomlRoot = "colored_range";

export const heatmapTomlRoot = "heatmap";

export const coloredStripTomlRoot = "colored_strip";

export const barTomlRoot = "bar";

export const binaryTomlRoot = "binary";

export const geneOrderTomlRoot = "gene_order";

export const msaTomlRoot = "MSA";

export const timescaleTomlRoot = "timescale";

// Where a timescale's bands go: rows beside the time axis (below or above a rectangular tree, along
// the axis in a circular one) or behind the tree.
export const timescalePositions = new Set(["below", "above", "behind"]);

export function datasetTypeColor(type, index = 0) {
  if (type === "LEAF_LABEL") return "#336633";
  if (type === "NODE") return "#8a3ffc";
  if (type === "BRANCH") return "#a8551f";
  if (type === "COLORED_RANGE") return "#0f8b8d";
  if (type === "COLORED_STRIP") return "#356638";
  if (type === "BAR") return "#1f77b4";
  if (type === "BINARY") return "#f8766d";
  if (type === "GENE_ORDER") return "#1f77b4";
  if (type === "MSA") return "#7a5195";
  if (type === "TIMESCALE") return "#c08a2d";
  return ["#d79a27", "#3b8bbf", "#b3528b", "#6d6bb8"][index % 4];
}

export const nodeDatasetShapeMap = new Map(symbolShapeOptions.map((option) => [option.label.toLowerCase(), option.value]));

// The datasets of an opened file: its text when it has at most one, else each [[dataset.<type>]]
// table on its own (source), plus that text moved down to its line in the file (parseText), so
// errors name file lines.
export function datasetFileParts(content) {
  const parts = splitDatasetDocuments(content);
  if (parts.length <= 1) {
    const text = contentWithoutByteOrderMark(content);
    return [{ source: text, parseText: text }];
  }
  return parts.map((part) => ({ source: part.text, parseText: "\n".repeat(part.line) + part.text }));
}

export function describeDataset(content) {
  const parts = splitDatasetDocuments(content);
  if (parts.length > 1) {
    throw new Error(t("Found {count} datasets ([[dataset.{root}]] on line {line}); one dataset is expected here", { count: parts.length, root: parts[1].root, line: parts[1].line + 1 }));
  }
  if (isLeafLabelDataset(content)) {
    const parsed = parseLeafLabelDataset(content);
    return { type: "LEAF_LABEL", name: parsed.config.general.name, items: parsed.rows.length, rows: parsed.rows, config: parsed.config };
  }
  if (isNodeDataset(content)) {
    const parsed = parseNodeDataset(content);
    return { type: "NODE", name: parsed.config.general.name, items: parsed.rows.length, rows: parsed.rows, config: parsed.config };
  }
  if (isBranchDataset(content)) {
    const parsed = parseBranchDataset(content);
    return { type: "BRANCH", name: parsed.config.general.name, items: parsed.rows.length, rows: parsed.rows, config: parsed.config };
  }
  if (isColoredRangeDataset(content)) {
    const parsed = parseColoredRangeDataset(content);
    return { type: "COLORED_RANGE", name: parsed.config.general.name, items: parsed.rows.length, rows: parsed.rows, config: parsed.config };
  }
  if (isHeatmapDataset(content)) {
    const parsed = parseHeatmapDataset(content);
    const datasetName = String(parsed.config.general.name || "").trim();
    return {
      type: "HEATMAP",
      ...(datasetName ? { name: datasetName } : {}),
      items: parsed.rows.length,
      color: parsed.config.cell.color_max || datasetTypeColor("HEATMAP"),
      columns: parsed.columns,
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isColoredStripDataset(content)) {
    const parsed = parseColoredStripDataset(content);
    const datasetName = String(parsed.config.general.name || "").trim();
    return {
      type: "COLORED_STRIP",
      ...(datasetName ? { name: datasetName } : {}),
      items: parsed.rows.length,
      color: parsed.rows.find((row) => row.color)?.color || datasetTypeColor("COLORED_STRIP"),
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isBarDataset(content)) {
    const parsed = parseBarDataset(content);
    const datasetName = String(parsed.config.general.name || "").trim();
    const palette = barColorPalette(parsed.config.bar);
    return {
      type: "BAR",
      ...(datasetName ? { name: datasetName } : {}),
      items: parsed.rows.length,
      color: palette[0] || datasetTypeColor("BAR"),
      columns: parsed.columns,
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isBinaryDataset(content)) {
    const parsed = parseBinaryDataset(content);
    const datasetName = String(parsed.config.general.name || "").trim();
    const palette = binaryColorPalette(parsed.config.symbol);
    return {
      type: "BINARY",
      ...(datasetName ? { name: datasetName } : {}),
      items: parsed.rows.length,
      color: palette[0] || datasetTypeColor("BINARY"),
      columns: parsed.columns,
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isGeneOrderDataset(content)) {
    const parsed = parseGeneOrderDataset(content);
    return {
      type: "GENE_ORDER",
      name: parsed.config.general.name,
      items: parsed.rows.length,
      color: parsed.rows.length ? geneColor(parsed, parsed.rows[0].gene) : datasetTypeColor("GENE_ORDER"),
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isMsaDataset(content)) {
    const parsed = parseMsaDataset(content);
    return {
      type: "MSA",
      name: parsed.config.general.name,
      items: parsed.rows.length,
      alignmentLength: msaAlignmentLength(parsed),
      color: datasetTypeColor("MSA"),
      rows: parsed.rows,
      config: parsed.config
    };
  }
  if (isTimescaleDataset(content)) {
    const parsed = parseTimescaleDataset(content);
    return {
      type: "TIMESCALE",
      name: parsed.config.general.name,
      items: parsed.rows.length,
      color: parsed.rows.find((row) => row.color)?.color || datasetTypeColor("TIMESCALE"),
      rows: parsed.rows,
      config: parsed.config
    };
  }
  const lines = datasetLines(content);
  const first = lines.find((line) => line.trim() && !line.startsWith("#")) || "DATASET_UNKNOWN";
  const type = first.includes("DATASET_") || first.includes("TREE_COLORS") ? first.trim().split(/\s+/)[0] : "DATASET_TEXT";
  const dataLines = lines.filter((line) => line.trim() && !line.startsWith("#") && !line.includes("SEPARATOR"));
  return { type, items: Math.max(dataLines.length - 1, 0) };
}

// In a file every setting of a dataset sits directly in its [[dataset.<type>]] table; in Biloba
// they are grouped into sections (config.general, config.label, ...). Which key goes in which
// section, per type; keys not listed here go in general. name, sep, data and enabled are not
// settings.
const labelKey = (key) => key.startsWith("label_") || key.startsWith("show_label");
const valueKey = (key) => key.startsWith("value_") || ["show_values", "round_values", "values_sci_notation", "binary_threshold", "scale"].includes(key);
const listed = (...keys) => (key) => keys.includes(key);

export const datasetConfigSections = {
  leaf_label: {},
  node: {
    node: listed("node_size", "shape", "fill", "scope", "border_color", "border_width")
  },
  branch: {
    branch: listed("color", "line_style", "width", "scope")
  },
  colored_range: {
    range: listed("fill_opacity", "border_opacity", "border_width", "show_border", "border_color", "color", "rounded_corner", "gradient", "scope"),
    label: (key) => labelKey(key) || key === "rotate_label"
  },
  heatmap: {
    value: valueKey,
    cell: listed("shape", "width_factor", "col_spacing", "row_spacing", "color_nan", "color_min", "color_mid", "color_max", "border_width", "border_color"),
    colname: (key) => key.startsWith("colname_") || key === "show_colname"
  },
  bar: {
    value: valueKey,
    bar: listed("border_width", "border_color", "width_factor", "show_baseline", "show_y_axis", "y_axis_position", "show_grid", "color_palette", "height_factor"),
    label: labelKey
  },
  binary: {
    symbol: listed("shape", "size_factor", "border_width", "border_color", "color_palette", "spacing_factor"),
    label: labelKey
  },
  gene_order: {
    gene: listed("anchor", "shape", "gene_colors", "track_width", "height_factor", "split_overlaps", "border_width", "border_color"),
    line: listed("show_midline", "midline_color", "midline_width"),
    axis: listed("show_axis", "axis_font_size", "show_scale"),
    label: labelKey
  },
  colored_strip: {
    label: labelKey,
    strip: listed("strip_width", "box_width", "box_border_width", "box_border_color", "line_width"),
    title: (key) => key.startsWith("name_") || key === "show_name"
  },
  timescale: {
    band: listed("position", "band_height", "opacity", "border_width", "border_color", "level_gap"),
    label: labelKey
  },
  MSA: {
    highlight: listed("highlight", "references", "highlight_disagreements", "colored_dots", "mark_references", "reference_fill", "reference_border_color", "reference_border_width"),
    consensus: listed("show_consensus", "consensus_threshold", "ignore_gaps", "show_conservation", "conservation_colors")
  }
};

const datasetReservedKeys = new Set(["name", "sep", "data", "enabled"]);

// The settings of a [[dataset.<root>]] table, grouped into sections; general has the name.
export function parseDatasetConfig(content, root) {
  const table = datasetTable(content, root);
  if (table.name !== undefined && typeof table.name !== "string") {
    throw new Error(t("[[dataset.{root}]] name must be text in quotes, like name = \"My dataset\"", { root }));
  }
  const name = String(table.name || "").trim();
  if (!name) throw new Error(t("[[dataset.{root}]] needs a non-empty name, like name = \"My dataset\"", { root }));
  const sections = Object.entries(datasetConfigSections[root] || {});
  /** @type {Record<string, Record<string, any>>} */
  const config = { general: { name }, ...Object.fromEntries(sections.map(([section]) => [section, {}])) };
  for (const [key, value] of Object.entries(table)) {
    if (datasetReservedKeys.has(key)) continue;
    const section = sections.find(([, matches]) => matches(key))?.[0] || "general";
    config[section][key] = value;
  }
  return config;
}

// Whether a [[dataset.<root>]] table says enabled = false.
export function isDatasetDisabledInFile(content, root) {
  return datasetTable(content, root).enabled === false;
}

export function isBilobaDataset(content) {
  return Object.values(datasetRootByType).includes(datasetRootOf(content));
}

export function isLeafLabelDataset(content) {
  return datasetRootOf(content) === leafLabelTomlRoot;
}

export function isNodeDataset(content) {
  return datasetRootOf(content) === nodeTomlRoot;
}

export function isBranchDataset(content) {
  return datasetRootOf(content) === branchTomlRoot;
}

export function isColoredRangeDataset(content) {
  return datasetRootOf(content) === coloredRangeTomlRoot;
}

export function isHeatmapDataset(content) {
  return datasetRootOf(content) === heatmapTomlRoot;
}

export function isColoredStripDataset(content) {
  return datasetRootOf(content) === coloredStripTomlRoot;
}

export function isBarDataset(content) {
  return datasetRootOf(content) === barTomlRoot;
}

export function isBinaryDataset(content) {
  return datasetRootOf(content) === binaryTomlRoot;
}

export function isGeneOrderDataset(content) {
  return datasetRootOf(content) === geneOrderTomlRoot;
}

export function isMsaDataset(content) {
  return datasetRootOf(content) === msaTomlRoot;
}

export function isTimescaleDataset(content) {
  return datasetRootOf(content) === timescaleTomlRoot;
}

export function parseRangeScope(value) {
  const normalized = String(value || "Clade").trim().toLowerCase();
  if (normalized === "label") return "label";
  if (normalized === "full") return "full";
  return "clade";
}

export function hasDatasetValue(row, key) {
  return Object.prototype.hasOwnProperty.call(row || {}, key) && String(row[key] ?? "").trim() !== "";
}

// Reads the data table of [[dataset.<root>]]: the header row names the columns of every later row.
// fileLine is the row's line in the whole file (0 when it cannot be told).
export function readDatasetRows(content, root) {
  const { text, sep, firstLine } = datasetDataBlock(content, root);
  if (!text.trim()) throw new Error(t("[[dataset.{root}]] data is empty", { root }));
  const { header, records } = readDatasetTable(text, sep, { section: `[[dataset.${root}]]` });
  return {
    header,
    rows: records.map(({ lineNumber, sourceLine, cells }) => ({
      lineNumber,
      fileLine: firstLine ? firstLine + lineNumber - 1 : 0,
      sourceLine,
      row: Object.fromEntries(header.map((key, index) => [key, cells[index] ?? ""]))
    }))
  };
}

export function parseDatasetTable(content, root) {
  return readDatasetRows(content, root).rows;
}

// An error about one row of the data that says which line and column to look at.
function rowError(root, record, message) {
  const where = record.fileLine ? t("Line {line}", { line: record.fileLine }) : t("Row {row} of [[dataset.{root}]] data", { row: record.lineNumber, root });
  return new Error(t("{where}: {message}", { where, message }));
}



export function parseLeafLabelDataset(content) {
  const config = parseDatasetConfig(content, leafLabelTomlRoot);
  const rows = [];
  for (const record of parseDatasetTable(content, leafLabelTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const targetId = row.id || row.tip_node;
    if (!targetId) throw rowError(leafLabelTomlRoot, record, t("the id column is empty"));
    const hasFontStyle = hasDatasetValue(row, "font_style");
    const fontStyle = hasFontStyle ? row.font_style : undefined;
    if (fontStyle && !leafLabelFontStyles.has(fontStyle)) {
      throw rowError(leafLabelTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "font_style", value: fontStyle, id: targetId, choices: [...leafLabelFontStyles].join(", ") }));
    }
    const hasFontSize = hasDatasetValue(row, "font_size");
    const fontSize = hasFontSize ? Number(row.font_size) : undefined;
    if (hasFontSize && (!Number.isFinite(fontSize) || fontSize <= 0)) {
      throw rowError(leafLabelTomlRoot, record, t("{key} \"{value}\" for {id} must be a number above 0", { key: "font_size", value: row.font_size, id: targetId }));
    }
    const hasNewLabel = hasDatasetValue(row, "new_label");
    const rawNewLabel = hasNewLabel ? String(row.new_label) : "";
    rows.push({
      id: targetId,
      tipNode: targetId,
      fontSize,
      fontStyle,
      fontColor: hasDatasetValue(row, "font_color") ? row.font_color : undefined,
      backgroundColor: hasDatasetValue(row, "background_color") ? row.background_color : undefined,
      newLabel: hasNewLabel ? rawNewLabel : "",
      hasNewLabel,
      lineNumber,
      sourceLine
    });
  }
  return { rows, config };
}

// The dataset-wide node_size, shape, fill, scope, border_color and border_width (used by every
// row that leaves its own empty) must be valid too.
function checkNodeDefaults(settings) {
  const has = (key) => settings[key] !== undefined && settings[key] !== null && settings[key] !== "";
  if (has("node_size") && !(Number(settings.node_size) > 0)) throw new Error(t("{key} \"{value}\" must be a number above 0", { key: "node_size", value: settings.node_size }));
  if (has("border_width") && !(Number(settings.border_width) >= 0)) throw new Error(t("{key} \"{value}\" must be a number, 0 or more", { key: "border_width", value: settings.border_width }));
  if (has("shape") && !nodeDatasetShapeMap.get(String(settings.shape).toLowerCase())) {
    throw new Error(t("{key} \"{value}\" must be one of {choices}", { key: "shape", value: settings.shape, choices: [...nodeDatasetShapeMap.keys()].join(", ") }));
  }
  if (has("scope") && !["node", "clade"].includes(String(settings.scope).toLowerCase())) throw new Error(t("{key} \"{value}\" must be node or clade", { key: "scope", value: settings.scope }));
}

export function parseNodeDataset(content) {
  const config = parseDatasetConfig(content, nodeTomlRoot);
  checkNodeDefaults(config.node || {});
  const rows = [];
  for (const record of parseDatasetTable(content, nodeTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const targetId = row.id || row.tip_node;
    if (!targetId) throw rowError(nodeTomlRoot, record, t("the id column is empty"));
    const hasSize = hasDatasetValue(row, "node_size");
    const size = hasSize ? Number(row.node_size) : undefined;
    if (hasSize && (!Number.isFinite(size) || size <= 0)) {
      throw rowError(nodeTomlRoot, record, t("{key} \"{value}\" for {id} must be a number above 0", { key: "node_size", value: row.node_size, id: targetId }));
    }
    const hasShape = hasDatasetValue(row, "shape");
    const shape = hasShape ? nodeDatasetShapeMap.get(String(row.shape).toLowerCase()) : undefined;
    if (hasShape && !shape) {
      throw rowError(nodeTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "shape", value: row.shape, id: targetId, choices: [...nodeDatasetShapeMap.keys()].join(", ") }));
    }
    const hasBorderWidth = hasDatasetValue(row, "border_width");
    const borderWidth = hasBorderWidth ? Number(row.border_width) : undefined;
    if (hasBorderWidth && (!Number.isFinite(borderWidth) || borderWidth < 0)) {
      throw rowError(nodeTomlRoot, record, t("{key} \"{value}\" for {id} must be a number, 0 or more", { key: "border_width", value: row.border_width, id: targetId }));
    }
    // Left undefined when the row has no scope: the dataset's own scope (default node) applies.
    const scope = hasDatasetValue(row, "scope") ? String(row.scope).toLowerCase() : undefined;
    if (scope !== undefined && !["node", "clade"].includes(scope)) throw rowError(nodeTomlRoot, record, t("{key} \"{value}\" for {id} must be node or clade", { key: "scope", value: row.scope, id: targetId }));
    rows.push({
      id: targetId,
      tipNode: targetId,
      size,
      shape,
      fillColor: hasDatasetValue(row, "fill") ? row.fill : undefined,
      borderColor: hasDatasetValue(row, "border_color") ? row.border_color : undefined,
      borderWidth,
      scope,
      ...nodeNameColumns(row, record, targetId),
      lineNumber,
      sourceLine
    });
  }
  return { rows, config };
}

// The label_* columns of a node row: the look of the node's name (an internal node's name is the
// clade name shown beside its collapsed triangle).
function nodeNameColumns(row, record, targetId) {
  const columns = {};
  const number = (key, check, message) => {
    if (!hasDatasetValue(row, key)) return undefined;
    const value = Number(row[key]);
    if (!Number.isFinite(value) || !check(value)) throw rowError(nodeTomlRoot, record, t(message, { key, value: row[key], id: targetId }));
    return value;
  };
  const fontSize = number("label_font_size", (value) => value > 0, msg("{key} \"{value}\" for {id} must be a number above 0"));
  const offsetX = number("label_offset_x", () => true, msg("{key} \"{value}\" for {id} must be a number"));
  const offsetY = number("label_offset_y", () => true, msg("{key} \"{value}\" for {id} must be a number"));
  if (fontSize !== undefined) columns.labelFontSize = fontSize;
  if (hasDatasetValue(row, "label_color")) columns.labelColor = row.label_color;
  if (hasDatasetValue(row, "label_font_style")) {
    if (!leafLabelFontStyles.has(row.label_font_style)) {
      throw rowError(nodeTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "label_font_style", value: row.label_font_style, id: targetId, choices: [...leafLabelFontStyles].join(", ") }));
    }
    columns.labelFontStyle = row.label_font_style;
  }
  if (offsetX !== undefined) columns.labelOffsetX = offsetX;
  if (offsetY !== undefined) columns.labelOffsetY = offsetY;
  return columns;
}

// The dataset-wide color, line_style, width and scope of a branch dataset must be valid too.
function checkBranchDefaults(settings) {
  const has = (key) => settings[key] !== undefined && settings[key] !== null && settings[key] !== "";
  if (has("width") && !(Number(settings.width) > 0)) throw new Error(t("{key} \"{value}\" must be a number above 0", { key: "width", value: settings.width }));
  if (has("line_style") && !branchLineStyles.has(String(settings.line_style).toLowerCase())) {
    throw new Error(t("{key} \"{value}\" must be one of {choices}", { key: "line_style", value: settings.line_style, choices: [...branchLineStyles].join(", ") }));
  }
  if (has("scope") && !["node", "clade"].includes(String(settings.scope).toLowerCase())) throw new Error(t("{key} \"{value}\" must be node or clade", { key: "scope", value: settings.scope }));
}

export function parseBranchDataset(content) {
  const config = parseDatasetConfig(content, branchTomlRoot);
  checkBranchDefaults(config.branch || {});
  const rows = [];
  for (const record of parseDatasetTable(content, branchTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const targetId = row.id;
    if (!targetId) throw rowError(branchTomlRoot, record, t("the id column is empty"));
    const number = (key, check, message) => {
      if (!hasDatasetValue(row, key)) return undefined;
      const value = Number(row[key]);
      if (!Number.isFinite(value) || !check(value)) throw rowError(branchTomlRoot, record, t(message, { key, value: row[key], id: targetId }));
      return value;
    };
    const lineStyle = hasDatasetValue(row, "line_style") ? String(row.line_style).toLowerCase() : undefined;
    if (lineStyle !== undefined && !branchLineStyles.has(lineStyle)) {
      throw rowError(branchTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "line_style", value: row.line_style, id: targetId, choices: [...branchLineStyles].join(", ") }));
    }
    const scope = hasDatasetValue(row, "scope") ? String(row.scope).toLowerCase() : undefined;
    if (scope !== undefined && !["node", "clade"].includes(scope)) throw rowError(branchTomlRoot, record, t("{key} \"{value}\" for {id} must be node or clade", { key: "scope", value: row.scope, id: targetId }));
    rows.push({
      id: targetId,
      color: hasDatasetValue(row, "color") ? row.color : undefined,
      lineStyle,
      width: number("width", (value) => value > 0, msg("{key} \"{value}\" for {id} must be a number above 0")),
      scope,
      triangleFill: hasDatasetValue(row, "triangle_fill") ? row.triangle_fill : undefined,
      triangleBorderColor: hasDatasetValue(row, "triangle_border_color") ? row.triangle_border_color : undefined,
      triangleBorderWidth: number("triangle_border_width", (value) => value >= 0, msg("{key} \"{value}\" for {id} must be a number, 0 or more")),
      lineNumber,
      sourceLine
    });
  }
  return { rows, config };
}

export function parseColoredRangeDataset(content) {
  const config = parseDatasetConfig(content, coloredRangeTomlRoot);
  const rows = [];
  for (const record of parseDatasetTable(content, coloredRangeTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const targetId = row.id;
    if (!targetId) throw rowError(coloredRangeTomlRoot, record, t("the id column is empty"));
    const fillOpacity = hasDatasetValue(row, "fill_opacity") ? Number(row.fill_opacity) : undefined;
    const borderOpacity = hasDatasetValue(row, "border_opacity") ? Number(row.border_opacity) : undefined;
    const borderWidth = hasDatasetValue(row, "border_width") ? Number(row.border_width) : undefined;
    const labelFontSize = hasDatasetValue(row, "label_font_size") ? Number(row.label_font_size) : undefined;
    const labelOffsetX = hasDatasetValue(row, "label_offset_x") ? Number(row.label_offset_x) : undefined;
    const labelOffsetY = hasDatasetValue(row, "label_offset_y") ? Number(row.label_offset_y) : undefined;
    rows.push({
      id: targetId,
      label: hasDatasetValue(row, "range_label") ? row.range_label : targetId,
      roundedCorner: hasDatasetValue(row, "rounded_corner") ? parseDatasetBoolean(row.rounded_corner, true) : undefined,
      gradient: hasDatasetValue(row, "gradient") ? parseDatasetBoolean(row.gradient, false) : undefined,
      rangeScope: hasDatasetValue(row, "scope") ? parseRangeScope(row.scope) : undefined,
      color: hasDatasetValue(row, "color") ? row.color : undefined,
      fillOpacity: Number.isFinite(fillOpacity) ? fillOpacity : undefined,
      borderOpacity: Number.isFinite(borderOpacity) ? borderOpacity : undefined,
      borderWidth: Number.isFinite(borderWidth) ? borderWidth : undefined,
      showBorder: hasDatasetValue(row, "show_border") ? parseDatasetBoolean(row.show_border, true) : undefined,
      borderColor: hasDatasetValue(row, "border_color") ? row.border_color : undefined,
      showLabel: hasDatasetValue(row, "show_label") ? parseDatasetBoolean(row.show_label, true) : undefined,
      labelFontSize: Number.isFinite(labelFontSize) && labelFontSize > 0 ? labelFontSize : undefined,
      edgeAlignedLabel: hasDatasetValue(row, "rotate_label") ? parseDatasetBoolean(row.rotate_label, false) : undefined,
      labelOffsetX: Number.isFinite(labelOffsetX) ? labelOffsetX : undefined,
      labelOffsetY: Number.isFinite(labelOffsetY) ? labelOffsetY : undefined,
      lineNumber,
      sourceLine
    });
  }
  return {
    rows,
    config
  };
}

export function parseHeatmapDataset(content) {
  const config = parseDatasetConfig(content, heatmapTomlRoot);
  const { header, rows: records } = readDatasetRows(content, heatmapTomlRoot);
  const columns = header.filter((column) => column && column !== "id");
  const rows = records.map(({ sourceLine, row, lineNumber, fileLine }) => {
    const id = row.id || "";
    return {
      id,
      values: Object.fromEntries(columns.map((column, columnIndex) => {
        const value = row[column] ?? "";
        const numeric = Number(value);
        return [column, value === "" || !Number.isFinite(numeric) ? null : numeric];
      })),
      lineNumber,
      fileLine,
      sourceLine
    };
  }).filter((row) => row.id);
  return {
    idColumn: "id",
    columns,
    rows,
    config
  };
}

export function parseBarDataset(content) {
  const config = parseDatasetConfig(content, barTomlRoot);
  const { header, rows: records } = readDatasetRows(content, barTomlRoot);
  const columns = header.filter((column) => column && column !== "id");
  const rows = records.map(({ sourceLine, row, lineNumber, fileLine }) => {
    return {
      id: row.id || "",
      values: Object.fromEntries(columns.map((column) => {
        const value = row[column] ?? "";
        const numeric = Number(value);
        return [column, value === "" || !Number.isFinite(numeric) ? null : numeric];
      })),
      lineNumber,
      fileLine,
      sourceLine
    };
  }).filter((row) => row.id);
  return {
    idColumn: "id",
    columns,
    rows,
    config
  };
}

export function parseBinaryDataset(content) {
  const config = parseDatasetConfig(content, binaryTomlRoot);
  const { header, rows: records } = readDatasetRows(content, binaryTomlRoot);
  const columns = header.filter((column) => column && column !== "id");
  const rows = records.map(({ sourceLine, row, lineNumber, fileLine }) => {
    return {
      id: row.id || "",
      values: Object.fromEntries(columns.map((column) => {
        const rawValue = row[column] ?? "";
        const numeric = Number(rawValue);
        return [column, rawValue === "" || !Number.isFinite(numeric) ? null : numeric > 0 ? 1 : numeric < 0 ? -1 : 0];
      })),
      lineNumber,
      fileLine,
      sourceLine
    };
  }).filter((row) => row.id);
  return {
    idColumn: "id",
    columns,
    rows,
    config
  };
}

export function parseColoredStripDataset(content) {
  const config = parseDatasetConfig(content, coloredStripTomlRoot);
  const rows = [];
  for (const record of parseDatasetTable(content, coloredStripTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const targetId = row.id || row.tip_node || row.label;
    if (!targetId) throw rowError(coloredStripTomlRoot, record, t("the id column is empty"));
    const hasRowConfig = ["strip_style", "start_position", "margin_left", "show_labels", "label_font_size", "label_color", "label_color_auto", "label_position", "label_rotation", "label_offset_x", "label_offset_y", "strip_width", "box_width", "box_border_width", "box_border_color", "line_width"]
      .some((key) => hasDatasetValue(row, key));
    const rowConfig = hasRowConfig ? {
      general: {
        ...(hasDatasetValue(row, "margin_left") ? { margin_left: Number(row.margin_left) } : {}),
        ...(hasDatasetValue(row, "strip_style") ? { strip_style: row.strip_style } : {}),
        ...(hasDatasetValue(row, "start_position") ? { start_position: row.start_position } : {})
      },
      label: {
        ...(hasDatasetValue(row, "show_labels") ? { show_labels: parseDatasetBoolean(row.show_labels, true) } : {}),
        ...(hasDatasetValue(row, "label_font_size") ? { label_font_size: Number(row.label_font_size) } : {}),
        ...(hasDatasetValue(row, "label_color") ? { label_color: row.label_color } : {}),
        ...(hasDatasetValue(row, "label_color_auto") ? { label_color_auto: parseDatasetBoolean(row.label_color_auto, false) } : {}),
        ...(hasDatasetValue(row, "label_position") ? { label_position: row.label_position } : {}),
        ...(hasDatasetValue(row, "label_rotation") ? { label_rotation: Number(row.label_rotation) } : {}),
        ...(hasDatasetValue(row, "label_offset_x") ? { label_offset_x: Number(row.label_offset_x) } : {}),
        ...(hasDatasetValue(row, "label_offset_y") ? { label_offset_y: Number(row.label_offset_y) } : {})
      },
      strip: {
        ...(hasDatasetValue(row, "strip_width")
          ? { strip_width: Number(row.strip_width) }
          : hasDatasetValue(row, "box_width") ? { strip_width: Number(row.box_width) } : {}),
        ...(hasDatasetValue(row, "box_border_width") ? { box_border_width: Number(row.box_border_width) } : {}),
        ...(hasDatasetValue(row, "box_border_color") ? { box_border_color: row.box_border_color } : {}),
        ...(hasDatasetValue(row, "line_width") ? { line_width: Number(row.line_width) } : {})
      }
    } : null;
    rows.push({
      id: targetId,
      label: hasDatasetValue(row, "strip_label") ? row.strip_label : (hasDatasetValue(row, "label") ? row.label : ""),
      color: hasDatasetValue(row, "color") ? row.color : undefined,
      ...(rowConfig ? { config: rowConfig } : {}),
      lineNumber,
      sourceLine
    });
  }
  return {
    rows,
    config
  };
}

// Gene clusters: one row per gene, all rows of one tip make its cluster. start and end are positions
// in base pairs, both included, in either order. direction turns the whole cluster, so the rows of
// a tip may not disagree about it.
export function parseGeneOrderDataset(content) {
  const config = parseDatasetConfig(content, geneOrderTomlRoot);
  const rows = [];
  const directions = new Map();
  for (const record of parseDatasetTable(content, geneOrderTomlRoot)) {
    const { row, lineNumber, fileLine, sourceLine } = record;
    const id = row.id;
    if (!id) throw rowError(geneOrderTomlRoot, record, t("the id column is empty"));
    if (!hasDatasetValue(row, "gene")) throw rowError(geneOrderTomlRoot, record, t("the {key} of {id} is empty", { key: "gene", id }));
    const number = (key) => {
      const value = Number(row[key]);
      if (!hasDatasetValue(row, key) || !Number.isFinite(value)) {
        throw rowError(geneOrderTomlRoot, record, t("{key} \"{value}\" for {id} must be a number", { key, value: row[key] ?? "", id }));
      }
      return value;
    };
    const ends = [number("start"), number("end")];
    const strand = readGeneStrand(row.strand);
    if (!strand) {
      throw rowError(geneOrderTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "strand", value: row.strand ?? "", id, choices: "forward, reverse, 1, -1" }));
    }
    let direction;
    if (hasDatasetValue(row, "direction")) {
      direction = readGeneDirection(row.direction);
      if (!direction) {
        throw rowError(geneOrderTomlRoot, record, t("{key} \"{value}\" for {id} must be one of {choices}", { key: "direction", value: row.direction, id, choices: "1, -1" }));
      }
      if (directions.has(id) && directions.get(id) !== direction) {
        throw rowError(geneOrderTomlRoot, record, t("direction \"{value}\" for {id} differs from an earlier row of {id}; a cluster has one direction", { value: row.direction, id }));
      }
      directions.set(id, direction);
    }
    rows.push({
      id,
      gene: row.gene,
      start: Math.min(...ends),
      end: Math.max(...ends),
      strand,
      ...(direction ? { direction } : {}),
      ...(hasDatasetValue(row, "color") ? { color: row.color } : {}),
      lineNumber,
      fileLine,
      sourceLine
    });
  }
  return { rows, config };
}

// An alignment: data holds aligned sequences in FASTA form (no table, so no sep).
export function parseMsaDataset(content) {
  const config = parseDatasetConfig(content, msaTomlRoot);
  const { text, firstLine } = datasetDataBlock(content, msaTomlRoot);
  const rows = parseAlignedFasta(text, { firstLine, section: `[[dataset.${msaTomlRoot}]]` });
  return { rows, config };
}

// A geological (or any) timescale: named intervals of the time axis, drawn as colored bands. start
// and end are in the axis's units as shown (for example Ma); level 1 is the row farthest from the
// tree, higher levels lie closer to it.
export function parseTimescaleDataset(content) {
  const config = parseDatasetConfig(content, timescaleTomlRoot);
  const band = config.band || {};
  if (band.position !== undefined && !timescalePositions.has(String(band.position).toLowerCase())) {
    throw new Error(t("{key} \"{value}\" must be one of {choices}", { key: "position", value: band.position, choices: [...timescalePositions].join(", ") }));
  }
  const rows = [];
  for (const record of parseDatasetTable(content, timescaleTomlRoot)) {
    const { row, lineNumber, sourceLine } = record;
    const id = row.id;
    if (!id) throw rowError(timescaleTomlRoot, record, t("the id column is empty"));
    const number = (key) => {
      const value = Number(row[key]);
      if (!hasDatasetValue(row, key) || !Number.isFinite(value)) {
        throw rowError(timescaleTomlRoot, record, t("{key} \"{value}\" for {id} must be a number", { key, value: row[key] ?? "", id }));
      }
      return value;
    };
    const start = number("start");
    const end = number("end");
    let level = 1;
    if (hasDatasetValue(row, "level")) {
      level = Number(row.level);
      if (!Number.isInteger(level) || level < 1) {
        throw rowError(timescaleTomlRoot, record, t("{key} \"{value}\" for {id} must be a whole number, 1 or more", { key: "level", value: row.level, id }));
      }
    }
    rows.push({
      id,
      start,
      end,
      color: hasDatasetValue(row, "color") ? row.color : undefined,
      shortLabel: hasDatasetValue(row, "short_label") ? String(row.short_label) : "",
      level,
      lineNumber,
      sourceLine
    });
  }
  return { rows, config };
}

export const datasetRootByType = {
  LEAF_LABEL: leafLabelTomlRoot,
  NODE: nodeTomlRoot,
  BRANCH: branchTomlRoot,
  COLORED_RANGE: coloredRangeTomlRoot,
  HEATMAP: heatmapTomlRoot,
  COLORED_STRIP: coloredStripTomlRoot,
  BAR: barTomlRoot,
  BINARY: binaryTomlRoot,
  GENE_ORDER: geneOrderTomlRoot,
  MSA: msaTomlRoot,
  TIMESCALE: timescaleTomlRoot
};
