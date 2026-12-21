import { msg } from "../i18nCore.js";
import { nodeDatasetShapeMap } from "./parse.js";

// Node symbol dataset: setting -> [row key, label, converts the setting's value to the row's].
export const nodeElementSettings = {
  node: {
    node_size: ["size", msg("size")],
    shape: ["shape", msg("shape"), (value) => nodeDatasetShapeMap.get(String(value).toLowerCase())],
    fill: ["fillColor", msg("fill")],
    border_color: ["borderColor", msg("border color")],
    border_width: ["borderWidth", msg("border width")],
    scope: ["scope", msg("scope"), (value) => String(value).toLowerCase()]
  }
};

// Branch style dataset: setting -> [row key, label, converts the setting's value to the row's].
export const branchElementSettings = {
  branch: {
    color: ["color", msg("color")],
    line_style: ["lineStyle", msg("line style"), (value) => String(value).toLowerCase()],
    width: ["width", msg("width"), (value) => Number(value)],
    scope: ["scope", msg("scope"), (value) => String(value).toLowerCase()]
  }
};

export const coloredRangeElementSettings = {
  range: {
    scope: ["rangeScope", msg("scope")],
    color: ["color", msg("color")],
    rounded_corner: ["roundedCorner", msg("rounded corners")],
    gradient: ["gradient", msg("gradient")],
    fill_opacity: ["fillOpacity", msg("fill opacity")],
    border_opacity: ["borderOpacity", msg("border opacity")],
    border_width: ["borderWidth", msg("border width")],
    show_border: ["showBorder", msg("show border")],
    border_color: ["borderColor", msg("border color")]
  },
  label: {
    show_label: ["showLabel", msg("show labels")],
    label_font_size: ["labelFontSize", msg("label font size")],
    rotate_label: ["edgeAlignedLabel", msg("label alignment")],
    label_offset_x: ["labelOffsetX", msg("label offset x")],
    label_offset_y: ["labelOffsetY", msg("label offset y")]
  }
};

export const coloredStripElementSettings = {
  general: { strip_style: msg("style"), start_position: msg("start position") },
  strip: {
    strip_width: msg("width"),
    box_border_width: msg("box border width"),
    box_border_color: msg("box border color"),
    line_width: msg("line width")
  },
  label: {
    show_labels: msg("show labels"),
    label_font_size: msg("label font size"),
    label_color: msg("label color"),
    label_color_auto: msg("automatic label color"),
    label_position: msg("label position"),
    label_rotation: msg("label rotation"),
    label_offset_x: msg("label offset x"),
    label_offset_y: msg("label offset y")
  }
};

export function datasetElementSetting(dataset, section, key) {
  if (dataset.type === "COLORED_RANGE") {
    const [rowKey, label] = coloredRangeElementSettings[section]?.[key] || [];
    return rowKey ? { rowKey, label } : null;
  }
  if (dataset.type === "NODE" || dataset.type === "BRANCH") {
    const settings = dataset.type === "NODE" ? nodeElementSettings : branchElementSettings;
    const [rowKey, label, convert] = settings[section]?.[key] || [];
    return rowKey ? { rowKey, label, convert } : null;
  }
  if (dataset.type === "COLORED_STRIP") {
    const label = coloredStripElementSettings[section]?.[key];
    return label ? { section, key, label } : null;
  }
  return null;
}

export function setDatasetElementSetting(rows, setting, value) {
  return rows.map((row) => {
    if (setting.rowKey) {
      const next = { ...row };
      const rowValue = setting.convert && value !== undefined && value !== null && value !== "" ? setting.convert(value) : value;
      if (rowValue === undefined || rowValue === null || rowValue === "") delete next[setting.rowKey];
      else next[setting.rowKey] = rowValue;
      return next;
    }
    const rowConfig = { ...(row.config || {}) };
    const sectionConfig = { ...(rowConfig[setting.section] || {}) };
    if (value === undefined || value === null || value === "") delete sectionConfig[setting.key];
    else sectionConfig[setting.key] = value;
    rowConfig[setting.section] = sectionConfig;
    return { ...row, config: rowConfig };
  });
}
