import { barStyle, heatmapConfigNumber, heatmapConfigValue } from "./config.js";

// The value scale of bar charts: where values end up along a bar, and the ticks of the value axis
// and its grid lines.

/** The value that fills a whole bar of `column` (grouped, faceted) or of a stacked bar. */
export function barScaleMax(style, stats, column) {
  if (style === "percent-stacked") return 100;
  if (style === "faceted") return Math.max(stats.byColumn?.[column]?.max || stats.max, 1);
  if (style === "grouped") return Math.max(stats.max, 1);
  return Math.max(stats.maxSum, 1);
}

/**
 * One value scale per chart: a single one, or one per column when faceted.
 * `start` is the chart's offset in the track, `max` the value at its full width.
 */
export function barAxisPanels(dataset, stats, trackStart, trackWidth, facetGap) {
  const style = barStyle(dataset);
  const columns = dataset.columns?.length ? dataset.columns : ["value"];
  const percent = style === "percent-stacked";
  if (style !== "faceted") return [{ start: trackStart, max: barScaleMax(style, stats, columns[0]), percent }];
  return columns.map((column, index) => ({
    start: trackStart + index * (trackWidth + facetGap),
    max: barScaleMax(style, stats, column),
    percent
  }));
}

/**
 * Where the value axis is drawn: "bottom" (below the last tip; past it in circular layouts, the
 * default) or "top" (above the first tip; past it in circular layouts).
 */
export function barAxisPosition(dataset) {
  const value = String(heatmapConfigValue(dataset.config?.bar || {}, "y_axis_position", "bottom") || "").trim().toLowerCase();
  return value === "top" ? "top" : "bottom";
}

/** Font size of the axis numbers: that of the chart's title. */
export function barAxisFontSize(dataset) {
  return Math.max(1, heatmapConfigNumber(dataset.config?.label || {}, "label_font_size", 10));
}

/** A round step (1, 2, 2.5, 5 × 10ⁿ) that splits `max` into at most `count` parts. */
export function niceStep(max, count) {
  const rough = max / Math.max(count, 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

function stepDecimals(step) {
  for (let decimals = 0; decimals < 12; decimals += 1) {
    const scaled = step * 10 ** decimals;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9 * Math.max(1, scaled)) return decimals;
  }
  return 12;
}

/**
 * Ticks from 0 to at most `max` at round steps, as many as fit (up to `maxCount` steps): each
 * label's extent along the axis (`labelSpan(text)`) plus `gap` must fit between two ticks
 * `length` pixels apart at full scale. Returns [{ value, fraction, label }].
 */
export function barAxisTicks(max, length, { percent = false, labelSpan = /** @type {(text: string) => number} */ (() => 0), gap = 4, maxCount = 5 } = {}) {
  if (!(max > 0) || !(length > 0)) return [];
  let ticks = [];
  for (let count = maxCount; count >= 1; count -= 1) {
    const step = niceStep(max, count);
    const decimals = stepDecimals(step);
    ticks = [];
    for (let index = 0; index * step <= max * (1 + 1e-9); index += 1) {
      const value = Number((index * step).toFixed(decimals));
      ticks.push({ value, fraction: value / max, label: `${value.toFixed(decimals)}${percent ? "%" : ""}` });
    }
    const spacing = (step / max) * length;
    if (ticks.every((tick) => labelSpan(tick.label) + gap <= spacing)) return ticks;
  }
  return ticks;
}
