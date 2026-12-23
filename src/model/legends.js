import { geneColorMap } from "../datasets/geneOrder.js";
import { msaLegendEntries } from "../datasets/msa.js";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween
} from "lucide-react";
import { DS_SCALE_CATEGORY10_COLORS } from "../utils/color.js";
import {
  barColorPalette,
  binaryColorPalette,
  binarySymbolShapes,
  heatmapConfigNumber,
  heatmapConfigValue
} from "../datasets/config.js";
import { labelSourceOptions } from "./settings.js";
import { clampNumber } from "../utils/numbers.js";
import { formatHeatmapValue, heatmapDatasetStats, heatmapGradientColorAtRatio } from "../datasets/tracks.js";
import { msg, t } from "../i18nCore.js";

export const legendShapeOptions = [
  { value: "square", label: msg("Square") },
  { value: "circle", label: msg("Circle") },
  { value: "triangle", label: msg("Triangle") },
  { value: "diamond", label: msg("Diamond") },
  { value: "star", label: msg("Star") },
  // Lines are drawn in the fill color, as thick as the stroke width; the stroke color is not used.
  { value: "line", label: msg("Horizontal line") },
  { value: "dashed_line", label: msg("Dashed line") }
];

export function isLegendLine(shape) {
  return shape === "line" || shape === "dashed_line";
}

// The thickness a category gets when it is switched to a line with a thinner (or no) outline.
export const LEGEND_LINE_WIDTH = 2;

export const legendAlignmentOptions = [
  { value: "left", label: msg("Left edges"), icon: AlignStartVertical },
  { value: "center-x", label: msg("Horizontal centers"), icon: AlignCenterVertical },
  { value: "right", label: msg("Right edges"), icon: AlignEndVertical },
  { value: "distribute-x", label: msg("Distribute horizontally"), icon: AlignHorizontalSpaceBetween },
  { value: "top", label: msg("Top edges"), icon: AlignStartHorizontal },
  { value: "center-y", label: msg("Vertical centers"), icon: AlignCenterHorizontal },
  { value: "bottom", label: msg("Bottom edges"), icon: AlignEndHorizontal },
  { value: "distribute-y", label: msg("Distribute vertically"), icon: AlignVerticalSpaceBetween }
];

export const LEGEND_DEFAULT_X = 24;

export const LEGEND_DEFAULT_Y = 72;

export const LEGEND_STACK_GAP = 16;

export function normalizeLegendEntry(entry = {}, index = 0) {
  return {
    id: String(entry.id || crypto.randomUUID()),
    label: String(entry.label || `Category ${index + 1}`),
    shape: legendShapeOptions.some((option) => option.value === entry.shape) ? entry.shape : "square",
    fillColor: String(entry.fillColor || DS_SCALE_CATEGORY10_COLORS[index % DS_SCALE_CATEGORY10_COLORS.length]),
    strokeColor: String(entry.strokeColor || "#4a554b"),
    strokeWidth: clampNumber(entry.strokeWidth, 0, 12, 1)
  };
}

export function normalizeLegend(legend = {}, index = 0) {
  return {
    id: String(legend.id || crypto.randomUUID()),
    title: String(legend.title || `Legend ${index + 1}`),
    showTitle: legend.showTitle !== false,
    // Whether it is drawn: switched with the eye button in the sidebar's legend list.
    enabled: legend.enabled !== false,
    x: Number.isFinite(Number(legend.x)) ? Number(legend.x) : LEGEND_DEFAULT_X,
    y: Number.isFinite(Number(legend.y)) ? Number(legend.y) : LEGEND_DEFAULT_Y + index * 140,
    showBorder: legend.showBorder === true,
    showDivider: legend.showDivider === true,
    // Without a background the tree shows through between the legend's text and symbols.
    showBackground: legend.showBackground !== false,
    backgroundColor: String(legend.backgroundColor || "#ffffff"),
    borderColor: String(legend.borderColor || "#6b756b"),
    borderWidth: clampNumber(legend.borderWidth, 0, 12, 1),
    titleColor: String(legend.titleColor || "#1f2621"),
    textColor: String(legend.textColor || "#242a25"),
    titleSize: clampNumber(legend.titleSize, 8, 72, 20),
    textSize: clampNumber(legend.textSize, 8, 72, 16),
    symbolSize: clampNumber(legend.symbolSize, 4, 64, 16),
    categoryGap: clampNumber(legend.categoryGap, 0, 64, 7),
    entries: (Array.isArray(legend.entries) ? legend.entries : []).map(normalizeLegendEntry)
  };
}

export function normalizeLegends(legends = []) {
  return (Array.isArray(legends) ? legends : []).map(normalizeLegend);
}

export function legendDimensions(legend) {
  const normalized = normalizeLegend(legend);
  const padding = 12;
  const titleWidth = normalized.showTitle ? normalized.title.length * normalized.titleSize * 0.58 : 0;
  const entryWidth = normalized.entries.reduce((max, entry) => Math.max(max, entry.label.length * normalized.textSize * 0.56), 0);
  const width = Math.max(112, titleWidth + padding * 2, normalized.symbolSize + 12 + entryWidth + padding * 2);
  // A hidden title takes no room, and the divider under it is not drawn.
  const titleHeight = normalized.showTitle ? normalized.titleSize * 1.25 : 0;
  const itemHeight = Math.max(normalized.symbolSize, normalized.textSize * 1.2);
  const rowHeight = normalized.symbolSize + normalized.categoryGap;
  const entriesHeight = normalized.entries.length
    ? itemHeight + Math.max(0, normalized.entries.length - 1) * rowHeight
    : 0;
  const dividerGap = !normalized.showTitle ? 0 : normalized.showDivider ? 10 : 5;
  return { width, height: padding * 2 + titleHeight + dividerGap + entriesHeight, padding, titleHeight, itemHeight, rowHeight, dividerGap };
}

// How much of a legend, in pixels, always shows at the edge of the canvas.
export const LEGEND_MIN_VISIBLE = 40;

// The legend moved as little as needed for part of it to lie inside the canvas; the same object when
// it already does. Legends have canvas pixel positions, so one placed in a large window could
// otherwise lie outside a smaller one, where panning and zooming cannot bring it back.
export function keepLegendInView(legend, { width, height }) {
  const normalized = normalizeLegend(legend);
  const size = legendDimensions(normalized);
  const place = (start, length, view) => {
    const visible = Math.min(LEGEND_MIN_VISIBLE, length, view);
    return Math.max(visible - length, Math.min(view - visible, start));
  };
  const x = place(normalized.x, size.width, width);
  const y = place(normalized.y, size.height, height);
  return x === legend.x && y === legend.y ? legend : { ...legend, x, y };
}

// All legends kept in view; the same array when none had to move.
export function keepLegendsInView(legends, view) {
  const placed = legends.map((legend) => keepLegendInView(legend, view));
  return placed.some((legend, index) => legend !== legends[index]) ? placed : legends;
}

export function nextLegendPosition(legends = []) {
  const bottom = legends.reduce((lowest, legend, index) => {
    const normalized = normalizeLegend(legend, index);
    const { height } = legendDimensions(normalized);
    return Math.max(lowest, normalized.y + height);
  }, LEGEND_DEFAULT_Y - LEGEND_STACK_GAP);
  return {
    x: LEGEND_DEFAULT_X,
    y: legends.length ? bottom + LEGEND_STACK_GAP : LEGEND_DEFAULT_Y
  };
}

export function createManualLegend(index = 0, position = {}) {
  return normalizeLegend({
    title: t("Legend title"),
    x: position.x ?? LEGEND_DEFAULT_X,
    y: position.y ?? LEGEND_DEFAULT_Y,
    entries: [
      { label: t("Category {number}", { number: 1 }), fillColor: DS_SCALE_CATEGORY10_COLORS[0] },
      { label: t("Category {number}", { number: 2 }), fillColor: DS_SCALE_CATEGORY10_COLORS[1] }
    ]
  }, index);
}

export function inferHeatmapLegendEntries(dataset) {
  const stats = heatmapDatasetStats(dataset);
  const min = stats.min;
  const max = stats.max;
  const range = max - min;
  const ratios = [0, 0.25, 0.5, 0.75, 1];
  const cellConfig = dataset.config?.cell || {};
  const configuredShape = String(heatmapConfigValue(cellConfig, "shape", "square") || "square").toLowerCase();
  const shape = legendShapeOptions.some((option) => option.value === configuredShape) ? configuredShape : "square";
  const strokeColor = String(heatmapConfigValue(cellConfig, "border_color", "#000000"));
  const strokeWidth = Math.max(0, heatmapConfigNumber(cellConfig, "border_width", 0));
  const valueConfig = dataset.config?.value || {};
  return ratios.map((ratio) => {
    const value = min + range * ratio;
    return {
      label: formatHeatmapValue(value, valueConfig),
      fillColor: range > 0
        ? heatmapGradientColorAtRatio(dataset, ratio)
        : heatmapConfigValue(cellConfig, "color_max", dataset.color || "#C10077"),
      shape,
      strokeColor,
      strokeWidth
    };
  });
}

const supportLabelSources = ["bootstrap", "sh-alrt"];

/**
 * What a legend of the support values drawn as branch label symbols needs, or null when none are
 * drawn: branch labels are off, show something else or are text, or the tree has no support values.
 * @param {any} settings View settings.
 * @param {Record<string, { values: number[] }>} [ranges] The tree's values per branch label source.
 * @returns {{ name: string, entries: any[] } | null}
 */
export function supportLegendSource(settings, ranges = {}) {
  const source = settings.nodeLabelSource;
  if (!settings.showBootstrap || !supportLabelSources.includes(source)) return null;
  // Nodes without a support value count as 0 in the ranges, so 0 alone means the tree has none.
  if (!ranges[source]?.values?.some((value) => value !== 0)) return null;
  const single = {
    min: settings.nodeLabelMin,
    max: settings.nodeLabelMax,
    shape: settings.symbolShape,
    fillColor: settings.symbolFillColor,
    borderColor: settings.symbolBorderColor,
    borderWidth: settings.symbolBorderWidth
  };
  const rules = settings.nodeLabelStyle === "different-symbols"
    ? settings.symbolRules || []
    : settings.nodeLabelStyle === "symbol" ? [single] : [];
  const entries = rules.filter((rule) => rule.min <= rule.max).map((rule) => ({
    label: rule.min === rule.max ? String(rule.min) : `${rule.min}\u2013${rule.max}`,
    fillColor: rule.fillColor,
    strokeColor: rule.borderColor,
    strokeWidth: rule.borderWidth,
    shape: rule.shape === "rectangle" ? "square" : rule.shape
  }));
  if (!entries.length) return null;
  return { name: labelSourceOptions.find((option) => option.value === source).label, entries };
}

export function inferLegendFromDataset(dataset, index = 0, position = {}) {
  if (!dataset) return null;
  const palette = dataset.type === "BAR"
    ? barColorPalette(dataset.config?.bar || {})
    : dataset.type === "BINARY"
      ? binaryColorPalette(dataset.config?.symbol || {})
      : DS_SCALE_CATEGORY10_COLORS;
  const shapes = dataset.type === "BINARY" ? binarySymbolShapes(dataset.config?.symbol || {}) : [];
  let candidates = [];
  if (dataset.type === "HEATMAP") {
    candidates = inferHeatmapLegendEntries(dataset);
  } else if (dataset.type === "GENE_ORDER") {
    candidates = [...geneColorMap(dataset)].map(([label, fillColor]) => ({ label, fillColor }));
  } else if (dataset.type === "MSA") {
    candidates = msaLegendEntries(dataset);
  } else if (["BAR", "BINARY"].includes(dataset.type) && dataset.columns?.length) {
    candidates = dataset.columns.map((label, entryIndex) => ({ label, fillColor: palette[entryIndex % palette.length], shape: shapes[entryIndex % shapes.length] }));
  } else {
    candidates = (dataset.rows || []).map((row, entryIndex) => ({
      label: row.label || row.name || row.text || row.value || row.id || `Category ${entryIndex + 1}`,
      fillColor: row.color || row.fillColor || row.fill || dataset.color || palette[entryIndex % palette.length],
      strokeColor: row.strokeColor || row.borderColor,
      shape: row.shape
    }));
  }
  const seen = new Set();
  const entries = dataset.type === "HEATMAP"
    ? candidates.slice(0, 5)
    : candidates.filter((entry) => {
        const key = `${entry.label}|${entry.fillColor}|${entry.shape || ""}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, dataset.type === "GENE_ORDER" ? undefined : 16);
  if (!entries.length) entries.push({ label: dataset.name || dataset.type, fillColor: dataset.color || palette[0] });
  return normalizeLegend({
    title: dataset.name || dataset.type || "Legend",
    x: position.x ?? LEGEND_DEFAULT_X,
    y: position.y ?? LEGEND_DEFAULT_Y,
    entries
  }, index);
}
