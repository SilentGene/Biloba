import { datasetConfigSections, datasetRootByType } from "./parse.js";
import { tomlTextBlock } from "./toml.js";
import { alignedFastaText } from "./msa.js";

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

export function datasetRowsForEditor(dataset, effects = {}, rowsOverride) {
  if (Array.isArray(rowsOverride)) return rowsOverride;
  if (dataset.rows?.length) return dataset.rows;
  if (dataset.type === "LEAF_LABEL") {
    return (effects.labelStyles || []).filter((style) => style.sourceDatasetId === dataset.id).map((style) => ({
      id: style.nodeId,
      fontSize: style.size,
      fontStyle: style.bold ? (style.italic ? "Bold-Italic" : "Bold") : style.italic ? "Italic" : undefined,
      fontColor: style.color,
      backgroundColor: style.background,
      newLabel: style.hasTextOverride ? style.text : undefined
    }));
  }
  if (dataset.type === "NODE") {
    return (effects.nodeStyles || []).filter((style) => style.sourceDatasetId === dataset.id).map((style) => ({
      id: style.nodeId,
      size: style.size,
      shape: style.shape,
      fillColor: style.fillColor,
      borderColor: style.borderColor,
      borderWidth: style.borderWidth,
      scope: style.scope
    }));
  }
  if (dataset.type === "COLORED_RANGE") {
    return (effects.coloredRanges || []).filter((range) => range.sourceDatasetId === dataset.id).map((range) => ({
      id: range.nodeIds?.[0],
      label: range.label,
      roundedCorner: range.roundedCorner,
      rangeScope: range.rangeScope,
      color: range.color,
      fillOpacity: range.fillOpacity,
      borderOpacity: range.borderOpacity,
      borderWidth: range.borderWidth,
      showBorder: range.showBorder,
      borderColor: range.borderColor,
      showLabel: range.showLabel,
      labelFontSize: range.labelFontSize,
      edgeAlignedLabel: range.edgeAlignedLabel
    }));
  }
  return [];
}

export function datasetEditableText(dataset, effects = {}, rowsOverride) {
  if (rowsOverride === undefined && dataset.sourceContent) return dataset.sourceContent;
  const root = datasetRootByType[dataset.type];
  if (!root) return String(dataset.rawContent || "");
  const rows = datasetRowsForEditor(dataset, effects, rowsOverride);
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
  } else if (dataset.type === "COLORED_RANGE") {
    headers = ["id", "range_label", "rounded_corner", "scope", "color", "fill_opacity", "border_opacity", "border_width", "show_border", "border_color", "show_label", "label_font_size", "rotate_label"];
    values = rows.map((row) => [row.id, row.label, row.roundedCorner, row.rangeScope, row.color, row.fillOpacity, row.borderOpacity, row.borderWidth, row.showBorder, row.borderColor, row.showLabel, row.labelFontSize, row.edgeAlignedLabel]);
  } else if (["HEATMAP", "BAR", "BINARY"].includes(dataset.type)) {
    headers = ["id", ...(dataset.columns || [])];
    values = rows.map((row) => [row.id, ...(dataset.columns || []).map((column) => row.values?.[column])]);
  } else if (dataset.type === "COLORED_STRIP") {
    headers = ["id", "strip_label", "color", "strip_style", "start_position", "margin_left", "show_labels", "label_font_size", "label_color", "label_color_auto", "label_position", "label_rotation", "label_shift", "strip_width", "box_border_width", "box_border_color", "line_width"];
    values = rows.map((row) => {
      const config = row.config || {};
      return [row.id, row.label, row.color, config.general?.strip_style, config.general?.start_position, config.general?.margin_left, config.label?.show_labels, config.label?.label_font_size, config.label?.label_color, config.label?.label_color_auto, config.label?.label_position, config.label?.label_rotation, config.label?.label_shift, config.strip?.strip_width ?? config.strip?.box_width, config.strip?.box_border_width, config.strip?.box_border_color, config.strip?.line_width];
    });
  }
  const table = [headers.join("\t"), ...values.map((row) => row.map(editableDatasetCell).join("\t"))].join("\n");
  return [`[[dataset.${root}]]`, ...editableConfigLines(root, config), `sep = "\\t"`, `data = ${tomlTextBlock(table)}`].join("\n") + "\n";
}
