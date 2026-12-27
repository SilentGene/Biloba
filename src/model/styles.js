import { clampNumber } from "../utils/numbers.js";
import { defaultColoredRangeBorderOpacity, defaultColoredRangeBorderWidth, defaultColoredRangeFillOpacity, defaultColoredRangeLabelFontSize } from "../datasets/config.js";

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

export function styleLineDash(lineStyle, width = 1) {
  if (lineStyle === "dashed") return [Math.max(6, width * 5), Math.max(4, width * 3)];
  if (lineStyle === "dotted") return [Math.max(1, width), Math.max(3, width * 3)];
  return undefined;
}
