// Helpers for Biloba project files (projectFile.js): datasets and view settings in a project.
import { buildTreeIndexes, collectLeaves } from "../model/tree.js";
import { upgradeLegacyDatasetHeaders } from "../datasets/table.js";
import { createDefaultSettings, defaultSettings } from "../model/settings.js";
import { datasetRootByType, datasetTypeColor, describeDataset, isDatasetDisabledInFile } from "../datasets/parse.js";
import { datasetRootOf } from "../datasets/toml.js";
import { datasetRowsForEditor } from "../datasets/editing.js";
import { resolveDatasetLeafTargets, resolveDatasetNodeTargets } from "../datasets/matching.js";
import { t } from "../i18nCore.js";

// A dataset stored in a project: the text of its [[dataset.<type>]] table. parseText is the same
// text moved down to its line in the project file, so errors name file lines.
export function datasetFromProjectContent(content, datasetIndex, parseText = content) {
  try {
    const root = datasetRootOf(content);
    if (!Object.values(datasetRootByType).includes(root)) throw new Error(t("unknown dataset type [[dataset.{root}]]", { root }));
    /** @type {Record<string, any>} */
    const parsed = describeDataset(upgradeLegacyDatasetHeaders(parseText));
    return {
      ...parsed,
      id: crypto.randomUUID(),
      name: parsed.name || `Dataset ${datasetIndex + 1}`,
      color: parsed.color || datasetTypeColor(parsed.type, datasetIndex),
      enabled: !isDatasetDisabledInFile(content, root),
      matched: 0,
      skipped: 0,
      sourceContent: withoutEnabledLine(content)
    };
  } catch (error) {
    throw new Error(t("Could not read dataset {value}: {message}", { value: datasetIndex + 1, message: error.message }));
  }
}

// The dataset text without its enabled = ... line: whether a dataset is shown is not part of it.
function withoutEnabledLine(content) {
  return content.replace(/^[ \t]*enabled[ \t]*=[ \t]*(true|false)[ \t]*(#.*)?\r?\n/m, "");
}

export const projectViewSettingFields = [
  ["x", "treeX"],
  ["y", "treeY"],
  ["zoom", "treeZoom"],
  ["layout", "layout"],
  ["layout_scale_x", "layoutScaleX"],
  ["layout_scale_y", "layoutScaleY"],
  ["radial_rotation", "radialRotation"],
  ["radial_arc", "radialArc"],
  ["radial_clockwise", "radialClockwise"],
  ["board_rotation", "boardRotation"],
  ["rectangular_rotation", "rectangularRotation"],
  ["rectangular_layout_style", "rectangularLayoutStyle"],
  ["collapsed_style", "collapsedStyle"],
  ["invert_tree", "invertTree"],
  ["show_root_branch", "showRootBranch"],
  ["unrooted_rotation", "unrootedRotation"],
  ["use_branch_lengths", "useBranchLengths"],
  ["label_size", "labelSize"],
  ["label_font", "labelFont"],
  ["label_color", "labelColor"],
  ["label_shift", "labelShift"],
  ["align_tips", "alignTips"],
  ["branch_color", "branchColor"],
  ["branch_width", "branchWidth"],
  ["guide_color", "guideColor"],
  ["guide_width", "guideWidth"],
  ["leaf_sorting", "leafSorting"],
  ["ring_gap", "ringGap"],
  ["show_scale", "showScale"],
  ["scale_bar_value", "scaleBarValue"],
  ["show_notes", "showNotes"],
  ["show_labels", "showLabels"],
  ["sample_tip_labels", "sampleTipLabels"],
  ["show_bootstrap", "showBootstrap"],
  ["node_label_source", "nodeLabelSource"],
  ["node_label_style", "nodeLabelStyle"],
  ["node_label_min", "nodeLabelMin"],
  ["node_label_max", "nodeLabelMax"],
  ["node_label_color", "nodeLabelColor"],
  ["node_label_size", "nodeLabelSize"],
  ["node_label_position", "nodeLabelPosition"],
  ["node_label_offset", "nodeLabelOffset"],
  ["node_label_decimals", "nodeLabelDecimals"],
  ["symbol_shape", "symbolShape"],
  ["symbol_fill_color", "symbolFillColor"],
  ["symbol_border_color", "symbolBorderColor"],
  ["symbol_border_width", "symbolBorderWidth"],
  ["symbol_size", "symbolSize"],
  ["show_leaf_symbol", "showLeafSymbol"],
  ["leaf_symbol_shape", "leafSymbolShape"],
  ["leaf_symbol_fill_color", "leafSymbolFillColor"],
  ["leaf_symbol_border_color", "leafSymbolBorderColor"],
  ["leaf_symbol_border_width", "leafSymbolBorderWidth"],
  ["leaf_symbol_size", "leafSymbolSize"],
  ["show_internal_symbol", "showInternalSymbol"],
  ["internal_symbol_shape", "internalSymbolShape"],
  ["internal_symbol_fill_color", "internalSymbolFillColor"],
  ["internal_symbol_border_color", "internalSymbolBorderColor"],
  ["internal_symbol_border_width", "internalSymbolBorderWidth"],
  ["internal_symbol_size", "internalSymbolSize"],
  ["branch_lengths_are_time", "branchLengthsAreTime"],
  ["time_scale_mode", "timeScaleMode"],
  ["time_scale_factor", "timeScaleFactor"],
  ["time_root_age", "timeRootAge"],
  ["time_direction", "timeDirection"],
  ["time_offset", "timeOffset"],
  ["time_unit", "timeUnit"],
  ["show_time_axis", "showTimeAxis"],
  ["time_axis_position", "timeAxisPosition"],
  ["time_axis_interval", "timeAxisInterval"],
  ["time_axis_minor_ticks", "timeAxisMinorTicks"],
  ["time_axis_font_size", "timeAxisFontSize"],
  ["time_axis_color", "timeAxisColor"],
  ["time_axis_line_width", "timeAxisLineWidth"],
  ["time_axis_decimals", "timeAxisDecimals"],
  ["time_axis_title", "timeAxisTitle"],
  ["show_time_grid", "showTimeGrid"],
  ["time_grid_color", "timeGridColor"],
  ["time_grid_width", "timeGridWidth"],
  ["time_grid_style", "timeGridStyle"],
  ["time_grid_minor", "timeGridMinor"],
  ["show_node_bars", "showNodeBars"],
  ["node_bar_source", "nodeBarSource"],
  ["node_bar_tips", "nodeBarTips"],
  ["node_bar_style", "nodeBarStyle"],
  ["node_bar_color", "nodeBarColor"],
  ["node_bar_opacity", "nodeBarOpacity"],
  ["node_bar_thickness", "nodeBarThickness"],
  ["node_bar_border_color", "nodeBarBorderColor"],
  ["node_bar_border_width", "nodeBarBorderWidth"],
  ["background", "background"]
];

// Settings from the [view] table's values (keys as in projectViewSettingFields).
export function viewSettingsFromValues(values = {}) {
  const settings = createDefaultSettings();
  projectViewSettingFields.forEach(([key, property]) => {
    if (!Object.hasOwn(values, key)) return;
    const value = values[key];
    const defaultValue = defaultSettings[property];
    if (typeof defaultValue === "number") settings[property] = Number(value);
    else if (typeof defaultValue === "boolean") settings[property] = Boolean(value);
    else if (defaultValue === null) settings[property] = value === "" || value === null ? null : Number(value);
    else settings[property] = String(value);
  });
  return settings;
}

export function matchedDatasetRowsForProject(dataset, tree) {
  const rows = datasetRowsForEditor(dataset);
  if (!tree || !rows.length) return [];
  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  if (["LEAF_LABEL", "COLORED_STRIP"].includes(dataset.type)) {
    return rows.filter((row) => resolveDatasetLeafTargets(row, indexes, leaves).length > 0);
  }
  if (["NODE", "COLORED_RANGE"].includes(dataset.type)) {
    return rows.filter((row) => resolveDatasetNodeTargets(row, indexes, leaves).length > 0);
  }
  if (["HEATMAP", "BAR", "BINARY", "GENE_ORDER"].includes(dataset.type)) {
    const leafTokens = new Set(leaves.flatMap((leaf) => [leaf.id, leaf.name].filter(Boolean).map((value) => String(value).toLowerCase())));
    return rows.filter((row) => leafTokens.has(String(row.id || "").toLowerCase()));
  }
  return rows;
}

export function encodeBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/(.{76})/g, "$1\n").trim();
}

export function decodeBase64(value) {
  const binary = atob(String(value || "").replace(/\s+/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
