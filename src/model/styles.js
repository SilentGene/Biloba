import { clampNumber, coerceNumber } from "../utils/numbers.js";
import { defaultColoredRangeBorderOpacity, defaultColoredRangeBorderWidth, defaultColoredRangeFillOpacity, defaultColoredRangeLabelFontSize } from "../datasets/config.js";
import { defaultSettings, symbolShapeOptions } from "./settings.js";

/**
 * @param {Partial<import("./types.js").ColoredRange>[]} [items]
 * @returns {import("./types.js").ColoredRange[]}
 */
export function normalizeColoredRanges(items = []) {
  return items
    .filter((item) => item && item.id && item.label)
    .map((item) => ({
      id: String(item.id),
      label: String(item.label),
      color: item.color || "#d79a27",
      fillOpacity: clampNumber(item.fillOpacity, 0, 1, defaultColoredRangeFillOpacity),
      borderOpacity: clampNumber(item.borderOpacity, 0, 1, defaultColoredRangeBorderOpacity),
      borderWidth: clampNumber(item.borderWidth, 0, 100, defaultColoredRangeBorderWidth),
      showBorder: item.showBorder !== false,
      borderColor: item.borderColor || undefined,
      roundedCorner: item.roundedCorner !== false,
      gradient: item.gradient === true,
      showLabel: item.showLabel !== false,
      edgeAlignedLabel: item.edgeAlignedLabel === true,
      labelFontSize: clampNumber(item.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize),
      rangeScope: ["label", "clade", "full"].includes(item.rangeScope) ? item.rangeScope : "clade",
      nodeIds: [...new Set(Array.isArray(item.nodeIds) ? item.nodeIds.map(String) : [])],
      sourceDatasetId: item.sourceDatasetId ? String(item.sourceDatasetId) : undefined,
      sourceDatasetType: item.sourceDatasetType ? String(item.sourceDatasetType) : undefined
    }));
}

/**
 * @param {Partial<import("./types.js").BranchStyle>[]} [items]
 * @returns {import("./types.js").BranchStyle[]}
 */
export function normalizeBranchStyles(items = []) {
  return items
    .filter((item) => item && item.nodeId && item.scope)
    .map((item) => ({
      id: item.id || crypto.randomUUID(),
      nodeId: String(item.nodeId),
      scope: item.scope === "clade" ? "clade" : "node",
      color: item.color || defaultSettings.branchColor,
      lineStyle: ["solid", "dashed", "dotted"].includes(item.lineStyle) ? item.lineStyle : "solid",
      widthFactor: coerceNumber(item.widthFactor, 1)
    }));
}

/**
 * @param {Partial<import("./types.js").LabelStyle>[]} [items]
 * @returns {import("./types.js").LabelStyle[]}
 */
export function normalizeLabelStyles(items = []) {
  return items
    .filter((item) => item && item.nodeId && item.scope)
    .map((item) => ({
      id: item.id || crypto.randomUUID(),
      nodeId: String(item.nodeId),
      scope: item.scope === "clade" ? "clade" : "node",
      kind: item.kind === "branch" ? "branch" : "tip",
      color: item.color === undefined ? undefined : (item.color || defaultSettings.labelColor),
      background: item.background,
      text: typeof item.text === "string" ? item.text : undefined,
      hasTextOverride: item.hasTextOverride === undefined ? (typeof item.text === "string" && item.text !== "" ? true : undefined) : Boolean(item.hasTextOverride),
      bold: item.bold === undefined ? undefined : Boolean(item.bold),
      italic: item.italic === undefined ? undefined : Boolean(item.italic),
      sizeFactor: item.sizeFactor === undefined ? undefined : coerceNumber(item.sizeFactor, 1),
      size: item.size === undefined ? undefined : coerceNumber(item.size, undefined),
      sourceDatasetId: item.sourceDatasetId ? String(item.sourceDatasetId) : undefined,
      sourceDatasetType: item.sourceDatasetType ? String(item.sourceDatasetType) : undefined
    }));
}

export function mergeDefinedStyleEntries(entries = []) {
  let merged = null;
  entries.forEach((entry) => {
    if (!entry) return;
    if (!merged) merged = {};
    Object.entries(entry).forEach(([key, value]) => {
      if (value !== undefined) merged[key] = value;
    });
  });
  return merged;
}

export function labelTextFromStyle(style, fallback) {
  return style?.hasTextOverride ? style.text : fallback;
}

/**
 * @param {Partial<import("./types.js").NodeStyle>[]} [items]
 * @returns {import("./types.js").NodeStyle[]}
 */
export function normalizeNodeStyles(items = []) {
  return items
    .filter((item) => item && item.nodeId && item.scope)
    .map((item) => ({
      id: item.id || crypto.randomUUID(),
      nodeId: String(item.nodeId),
      scope: item.scope === "clade" ? "clade" : "node",
      shape: item.shape === undefined ? undefined : (symbolShapeOptions.some((option) => option.value === item.shape) ? item.shape : "circle"),
      fillColor: item.fillColor === undefined ? undefined : (item.fillColor || "#000000"),
      borderColor: item.borderColor === undefined ? undefined : (item.borderColor || "#000000"),
      borderWidth: item.borderWidth === undefined ? undefined : coerceNumber(item.borderWidth, 0),
      size: item.size === undefined ? undefined : coerceNumber(item.size, 2),
      sourceDatasetId: item.sourceDatasetId ? String(item.sourceDatasetId) : undefined,
      sourceDatasetType: item.sourceDatasetType ? String(item.sourceDatasetType) : undefined
    }));
}

export function styleLineDash(lineStyle, width = 1) {
  if (lineStyle === "dashed") return [Math.max(6, width * 5), Math.max(4, width * 3)];
  if (lineStyle === "dotted") return [Math.max(1, width), Math.max(3, width * 3)];
  return undefined;
}
