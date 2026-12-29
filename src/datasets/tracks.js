import {
  barStyle,
  defaultColoredStripWidth,
  heatmapConfigBoolean,
  heatmapConfigNumber,
  heatmapConfigValue
} from "./config.js";
import { arrayMax, arrayMin, clampNumber } from "../utils/numbers.js";
import { colorToRgb, mixColors } from "../utils/color.js";
import { geneTrackWidth } from "./geneOrder.js";
import { msaTrackWidth } from "./msa.js";

// Dataset types drawn as tracks beside the tips (not in the unrooted layout).
export const trackDatasetTypes = ["HEATMAP", "COLORED_STRIP", "BAR", "BINARY", "GENE_ORDER", "MSA"];

/** Track types drawn only in the rectangular layout. */
export const rectangularOnlyTypes = ["GENE_ORDER", "MSA"];

/** Whether a dataset can be drawn in a layout: tracks not in unrooted, alignments and gene orders only in rectangular. */
export function datasetShownInLayout(dataset, layout) {
  if (rectangularOnlyTypes.includes(dataset?.type)) return layout === "rectangular";
  // Timescales go with the time axis, which the unrooted layout does not have.
  if (dataset?.type === "TIMESCALE") return layout !== "unrooted";
  return !(layout === "unrooted" && trackDatasetTypes.includes(dataset?.type));
}

/** Dataset types that can be drawn right behind each tip label instead of in the aligned track column. */
export const labelAttachableTypes = ["HEATMAP", "BINARY"];

/** Whether the dataset asks to be drawn behind each tip label (the "attach_to_labels" setting). */
export function datasetAttachedToLabels(dataset) {
  return labelAttachableTypes.includes(dataset?.type)
    && heatmapConfigBoolean(dataset.config?.general || {}, "attach_to_labels", false);
}

// `attachEnabled`: the layout can attach tracks to labels (rectangular, not inverted), so
// attached datasets take no room in the aligned track column.
function takesAlignedSpace(dataset, attachEnabled) {
  return !(attachEnabled && datasetAttachedToLabels(dataset));
}

export function datasetTrackMarginSlots(dataset) {
  if (!trackDatasetTypes.includes(dataset?.type)) return 0;
  const margin = heatmapConfigNumber(dataset.config?.general || {}, "margin_left", 0);
  return Number.isFinite(margin) ? margin : 0;
}

export function heatmapCellBodyWidth(dataset, leafGap) {
  const cellConfig = dataset.config?.cell || {};
  const rowSpacing = heatmapRowSpacing(cellConfig);
  const shape = String(heatmapConfigValue(cellConfig, "shape", "rectangle")).toLowerCase();
  const widthFactor = Math.max(0.1, heatmapConfigNumber(cellConfig, "width_factor", 1));
  const height = Math.max(Math.min(4, leafGap), leafGap - rowSpacing);
  return ["rectangle", "rectangle_rounded"].includes(shape)
    ? Math.max(4, height * widthFactor)
    : height;
}

export function heatmapCellTrackWidth(dataset, ringGap, leafGap) {
  const colSpacing = heatmapColumnSpacing(dataset.config?.cell || {});
  return Math.max(1, heatmapCellBodyWidth(dataset, leafGap) + colSpacing);
}

export function heatmapDatasetTrackWidth(dataset, ringGap, leafGap) {
  const columns = Math.max(dataset.columns?.length || 0, 1);
  const bodyWidth = heatmapCellBodyWidth(dataset, leafGap);
  const colSpacing = heatmapColumnSpacing(dataset.config?.cell || {});
  return columns * bodyWidth + Math.max(columns - 1, 0) * colSpacing;
}

export function coloredStripRowConfig(dataset, row) {
  const datasetConfig = dataset.config || {};
  const rowConfig = row?.config || {};
  return {
    ...datasetConfig,
    ...rowConfig,
    general: { ...(datasetConfig.general || {}), ...(rowConfig.general || {}) },
    label: { ...(datasetConfig.label || {}), ...(rowConfig.label || {}) },
    strip: { ...(datasetConfig.strip || {}), ...(rowConfig.strip || {}) }
  };
}

export function coloredStripConfigTrackWidth(config = {}) {
  const stripConfig = config.strip || {};
  const legacyBoxWidth = heatmapConfigNumber(stripConfig, "box_width", defaultColoredStripWidth);
  return Math.max(1, heatmapConfigNumber(stripConfig, "strip_width", legacyBoxWidth));
}

export function coloredStripTrackWidth(dataset) {
  const rowWidths = (dataset.rows || []).map((row) => coloredStripConfigTrackWidth(coloredStripRowConfig(dataset, row)));
  return rowWidths.length ? arrayMax(rowWidths) : coloredStripConfigTrackWidth(dataset.config || {});
}

/** The height of a tip's row in the rectangular layout, unless few tips share the height of the canvas. */
export function usualRowGap(labelSize) {
  return Math.max(labelSize + 6, 18);
}

/**
 * How much further from the tips the names of tracks and their columns are written: 0 for rows of
 * the usual height, up to half a row for the higher rows of few tips, which would cover the names.
 */
export function trackNameLift(leafGap, { labelSize }) {
  return Math.min(leafGap / 2, Math.max(0, leafGap - usualRowGap(labelSize)));
}

export function binarySymbolMetrics(dataset, leafGap) {
  const symbolConfig = dataset.config?.symbol || {};
  const sizeFactor = Math.max(0.05, heatmapConfigNumber(symbolConfig, "size_factor", 1));
  const size = Math.max(Math.min(4, leafGap), Math.min(leafGap * sizeFactor, leafGap * 2.4));
  const spacingFactor = Math.max(0, heatmapConfigNumber(symbolConfig, "spacing_factor", 0.2));
  return {
    size,
    spacing: size * spacingFactor,
    radius: size / 2,
    borderWidth: Math.max(0, heatmapConfigNumber(symbolConfig, "border_width", 1))
  };
}

export function binaryDatasetTrackWidth(dataset, leafGap) {
  const columns = Math.max(dataset.columns?.length || 0, 1);
  const metrics = binarySymbolMetrics(dataset, leafGap);
  return columns * metrics.size + Math.max(columns - 1, 0) * metrics.spacing;
}

export function barValueStats(dataset) {
  const rows = dataset.rows || [];
  const columns = dataset.columns || [];
  const values = rows.flatMap((row) => columns.map((column) => row.values?.[column]).filter(Number.isFinite));
  const rowSums = rows
    .map((row) => columns.reduce((sum, column) => sum + Math.max(0, Number(row.values?.[column]) || 0), 0))
    .filter(Number.isFinite);
  const byColumn = Object.fromEntries(columns.map((column) => {
    const columnValues = rows.map((row) => row.values?.[column]).filter(Number.isFinite);
    return [column, {
      max: columnValues.length ? Math.max(arrayMax(columnValues), 0) : 1
    }];
  }));
  return {
    max: values.length ? Math.max(arrayMax(values), 0) : 1,
    maxSum: rowSums.length ? Math.max(arrayMax(rowSums), 1) : 1,
    byColumn
  };
}

// Length in pixels of the longest bar (along the value axis): the automatic length, which follows
// the gap between tracks, times height_factor.
export function barMaxHeight(dataset, ringGap) {
  const factor = heatmapConfigNumber(dataset.config?.bar || {}, "height_factor", 1);
  const automatic = Math.max(48, Math.min(120, ringGap * 3.6));
  return automatic * (Number.isFinite(factor) && factor > 0 ? factor : 1);
}

export function barDatasetTrackWidth(dataset, ringGap) {
  const columns = Math.max(dataset.columns?.length || 0, 1);
  const style = barStyle(dataset);
  const baseWidth = barMaxHeight(dataset, ringGap);
  if (style === "faceted") return columns * baseWidth + Math.max(columns - 1, 0) * Math.max(4, ringGap * 0.28);
  return baseWidth;
}

export function datasetTrackPixelSpan(datasets = [], ringGap, leafGap, attachEnabled = false) {
  const aligned = datasets.filter((dataset) => takesAlignedSpace(dataset, attachEnabled));
  const attached = datasets.filter((dataset) => !takesAlignedSpace(dataset, attachEnabled));
  // Attached tracks start at their own label's end, so at most they stick out past the aligned start by their width.
  const attachedSpan = attached.length ? arrayMax(attached.map((dataset) => datasetTrackPixelSpan([dataset], ringGap, leafGap, false))) : 0;
  return attachedSpan + aligned.reduce((sum, dataset) => {
    const margin = datasetTrackMarginSlots(dataset) * ringGap;
    if (dataset.type === "HEATMAP") return sum + margin + heatmapDatasetTrackWidth(dataset, ringGap, leafGap);
    if (dataset.type === "COLORED_STRIP") return sum + margin + coloredStripTrackWidth(dataset);
    if (dataset.type === "BAR") return sum + margin + barDatasetTrackWidth(dataset, ringGap);
    if (dataset.type === "BINARY") return sum + margin + binaryDatasetTrackWidth(dataset, leafGap);
    if (dataset.type === "GENE_ORDER") return sum + margin + geneTrackWidth(dataset);
    if (dataset.type === "MSA") return sum + margin + msaTrackWidth(dataset, leafGap);
    return sum + margin + ringGap;
  }, 0);
}

export function heatmapDatasetStats(dataset) {
  const valuesForStats = (values) => values.map((value) => heatmapDisplayValue(value, dataset));
  const values = (dataset.rows || [])
    .flatMap((row) => Object.values(row.values || {}))
    .map((value) => heatmapDisplayValue(value, dataset))
    .filter(Number.isFinite);
  const byColumn = Object.fromEntries((dataset.columns || []).map((column) => {
    const columnValues = valuesForStats((dataset.rows || [])
      .map((row) => row.values?.[column])
      )
      .filter(Number.isFinite);
    return [column, {
      min: columnValues.length ? arrayMin(columnValues) : 0,
      max: columnValues.length ? arrayMax(columnValues) : 1
    }];
  }));
  return {
    min: values.length ? arrayMin(values) : 0,
    max: values.length ? arrayMax(values) : 1,
    byColumn
  };
}

export function heatmapBinaryThreshold(dataset) {
  const threshold = heatmapConfigNumber(dataset.config?.value || {}, "binary_threshold", null);
  return Number.isFinite(threshold) ? threshold : null;
}

export function heatmapDisplayValue(value, dataset) {
  if (!Number.isFinite(value)) return value;
  const threshold = heatmapBinaryThreshold(dataset);
  return threshold === null ? value : value > threshold ? 1 : 0;
}

export function heatmapGradientColorAtRatio(dataset, ratio) {
  const cellConfig = dataset.config?.cell || {};
  const colorMin = heatmapConfigValue(cellConfig, "color_min", "#DAEAD2");
  const colorMid = heatmapConfigValue(cellConfig, "color_mid", "");
  const colorMax = heatmapConfigValue(cellConfig, "color_max", dataset.color || "#C10077");
  const normalizedRatio = clampNumber(ratio, 0, 1, 0);
  if (colorMid) {
    return normalizedRatio <= 0.5
      ? mixColors(colorMin, colorMid, normalizedRatio / 0.5)
      : mixColors(colorMid, colorMax, (normalizedRatio - 0.5) / 0.5);
  }
  return mixColors(colorMin, colorMax, normalizedRatio);
}

export function heatmapCellColor(value, dataset, column) {
  const cellConfig = dataset.config?.cell || {};
  const displayValue = heatmapDisplayValue(value, dataset);
  if (!Number.isFinite(displayValue)) return heatmapConfigValue(cellConfig, "color_nan", "#000000");
  const stats = dataset.stats || heatmapDatasetStats(dataset);
  const columnStats = column ? stats.byColumn?.[column] : null;
  const min = columnStats?.min ?? stats.min;
  const max = columnStats?.max ?? stats.max;
  if (max <= min) return heatmapConfigValue(cellConfig, "color_max", dataset.color || "#C10077");
  const ratio = (displayValue - min) / (max - min);
  return heatmapGradientColorAtRatio(dataset, ratio);
}

export function heatmapColumnSpacing(cellConfig = {}) {
  return heatmapConfigNumber(cellConfig, "col_spacing", 0);
}

export function heatmapRowSpacing(cellConfig = {}) {
  return heatmapConfigNumber(cellConfig, "row_spacing", 0);
}

export function readableTextColor(background, fallback = "#000000") {
  const { red, green, blue } = colorToRgb(background, "#ffffff");
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance < 0.52 ? "#ffffff" : fallback;
}

export function formatHeatmapValue(value, config = {}) {
  if (!Number.isFinite(value)) return "";
  const roundDigits = heatmapConfigNumber(config, "round_values", null);
  const rounded = Number.isFinite(roundDigits) ? Number(value.toFixed(clampNumber(roundDigits, 0, 12, 0))) : value;
  if (heatmapConfigBoolean(config, "values_sci_notation", false)) {
    return rounded.toExponential(Number.isFinite(roundDigits) ? clampNumber(roundDigits, 0, 12, 1) : 1);
  }
  return String(rounded);
}

export function formatBarValue(value, config = {}) {
  return formatHeatmapValue(value, config);
}
