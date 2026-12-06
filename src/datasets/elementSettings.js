import { nodeDatasetShapeMap } from "./parse.js";

// Node symbol dataset: setting -> [row key, label, converts the setting's value to the row's].
export const nodeElementSettings = {
  node: {
    node_size: ["size", "size"],
    shape: ["shape", "shape", (value) => nodeDatasetShapeMap.get(String(value).toLowerCase())],
    fill: ["fillColor", "fill"],
    border_color: ["borderColor", "border color"],
    border_width: ["borderWidth", "border width"],
    scope: ["scope", "scope", (value) => String(value).toLowerCase()]
  }
};

// Branch style dataset: setting -> [row key, label, converts the setting's value to the row's].
export const branchElementSettings = {
  branch: {
    color: ["color", "color"],
    line_style: ["lineStyle", "line style", (value) => String(value).toLowerCase()],
    width: ["width", "width", (value) => Number(value)],
    scope: ["scope", "scope", (value) => String(value).toLowerCase()]
  }
};

export const coloredRangeElementSettings = {
  range: {
    scope: ["rangeScope", "scope"],
    color: ["color", "color"],
    rounded_corner: ["roundedCorner", "rounded corners"],
    fill_opacity: ["fillOpacity", "fill opacity"],
    border_opacity: ["borderOpacity", "border opacity"],
    border_width: ["borderWidth", "border width"],
    show_border: ["showBorder", "show border"],
    border_color: ["borderColor", "border color"]
  },
  label: {
    show_label: ["showLabel", "show labels"],
    label_font_size: ["labelFontSize", "label font size"],
    rotate_label: ["edgeAlignedLabel", "label alignment"]
  }
};

export const coloredStripElementSettings = {
  general: { strip_style: "style", start_position: "start position" },
  strip: {
    strip_width: "width",
    box_border_width: "box border width",
    box_border_color: "box border color",
    line_width: "line width"
  },
  label: {
    show_labels: "show labels",
    label_font_size: "label font size",
    label_color: "label color",
    label_color_auto: "automatic label color",
    label_position: "label position",
    label_rotation: "label rotation",
    label_shift: "label shift"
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
