import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "./config.js";

// Timescale datasets ([[dataset.timescale]]): named intervals of the time axis drawn as colored
// bands, such as geological periods. Their settings with defaults, and the rows as the axis
// drawing needs them (model/timeAxis.js places them).

export const timescaleDefaults = Object.freeze({
  position: "below",
  band_height: 14,
  opacity: 1,
  border_width: 0.5,
  border_color: "#ffffff",
  level_gap: 0,
  show_labels: true,
  label_font_size: 9,
  label_color: "auto"
});

export const timescalePositionOptions = ["below", "above", "behind"];

/**
 * @typedef {object} TimescaleSettings
 * @property {"below" | "above" | "behind"} position
 * @property {number} bandHeight Height of one row, in pixels.
 * @property {number} opacity
 * @property {number} borderWidth
 * @property {string} borderColor
 * @property {number} levelGap Space between rows, in pixels.
 * @property {boolean} showLabels
 * @property {number} fontSize
 * @property {string} labelColor A color, or "auto" (black or white, whichever reads better on the band).
 */

/** @returns {TimescaleSettings} */
export function timescaleSettings(dataset) {
  const band = dataset?.config?.band || {};
  const label = dataset?.config?.label || {};
  const position = String(heatmapConfigValue(band, "position", timescaleDefaults.position)).toLowerCase();
  return {
    position: timescalePositionOptions.includes(position) ? /** @type {any} */ (position) : "below",
    bandHeight: Math.max(1, heatmapConfigNumber(band, "band_height", timescaleDefaults.band_height)),
    opacity: Math.min(1, Math.max(0, heatmapConfigNumber(band, "opacity", timescaleDefaults.opacity))),
    borderWidth: Math.max(0, heatmapConfigNumber(band, "border_width", timescaleDefaults.border_width)),
    borderColor: String(heatmapConfigValue(band, "border_color", timescaleDefaults.border_color) || timescaleDefaults.border_color),
    levelGap: Math.max(0, heatmapConfigNumber(band, "level_gap", timescaleDefaults.level_gap)),
    showLabels: heatmapConfigBoolean(label, "show_labels", timescaleDefaults.show_labels),
    fontSize: Math.max(1, heatmapConfigNumber(label, "label_font_size", timescaleDefaults.label_font_size)),
    labelColor: String(heatmapConfigValue(label, "label_color", timescaleDefaults.label_color) || "auto")
  };
}

/**
 * @typedef {object} TimescaleBlock
 * @property {string} id The dataset's id.
 * @property {TimescaleSettings} settings
 * @property {{ id: string, start: number, end: number, color: string, shortLabel: string, level: number }[]} rows
 */

/**
 * The shown timescale datasets, in order.
 * @param {any[]} datasets
 * @returns {TimescaleBlock[]}
 */
export function timescaleBlocks(datasets = []) {
  return datasets
    .filter((dataset) => dataset?.type === "TIMESCALE" && dataset.enabled !== false && dataset.rows?.length)
    .map((dataset) => ({
      id: dataset.id,
      settings: timescaleSettings(dataset),
      rows: dataset.rows.map((row) => ({
        id: String(row.id),
        start: Number(row.start),
        end: Number(row.end),
        color: row.color || "#d9d9d9",
        shortLabel: row.shortLabel || "",
        level: Number(row.level) || 1
      })).filter((row) => Number.isFinite(row.start) && Number.isFinite(row.end))
    }));
}

/**
 * Rows that do not reach into the range of values from `low` to `high` (the axis), so are not drawn.
 * @param {any} dataset
 * @param {number} low
 * @param {number} high
 */
export function timescaleRowsOutside(dataset, low, high) {
  const from = Math.min(low, high);
  const to = Math.max(low, high);
  return (dataset?.rows || []).filter((row) => Math.max(row.start, row.end) <= from || Math.min(row.start, row.end) >= to);
}
