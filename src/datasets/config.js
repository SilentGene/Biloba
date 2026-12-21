import { msg } from "../i18nCore.js";
export const defaultColoredRangeFillOpacity = 0.16;

export const defaultColoredRangeBorderOpacity = 0.42;

export const defaultColoredRangeBorderWidth = 0.8;

export const defaultColoredRangeLabelFontSize = 10;

export const defaultColoredStripColor = "#356638";

export const defaultColoredStripWidth = 15;

export const coloredRangeScopeOptions = [
  { value: "label", label: msg("Label") },
  { value: "clade", label: msg("Clade") },
  { value: "full", label: msg("Full") }
];

export const coloredStripStyleOptions = [
  { value: "box", label: msg("Box") },
  { value: "line", label: msg("Line") },
  { value: "square bracket", label: msg("Square bracket") },
  { value: "extended square bracket", label: msg("Extended square bracket") },
  { value: "curly bracket", label: msg("Curly bracket") }
];

export const coloredStripStartOptions = [
  { value: "outside", label: msg("Outside leaf label rows") },
  { value: "middle", label: msg("Aligned with leaf centers") }
];

export const coloredStripLabelPositionOptions = [
  { value: "inside", label: msg("Inside") },
  { value: "outside", label: msg("Outside") }
];

export function parseDatasetBoolean(value, fallback = false) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["true", "yes", "1", "y"].includes(normalized)) return true;
  if (["false", "no", "0", "n"].includes(normalized)) return false;
  return fallback;
}

export function barStyle(dataset) {
  const normalized = String(heatmapConfigValue(dataset.config?.general || {}, "bar_style", "stacked") || "stacked")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (normalized === "faceted") return "faceted";
  if (normalized === "grouped") return "grouped";
  if (normalized === "percent stacked") return "percent-stacked";
  return "stacked";
}

export function barColorPalette(barConfig = {}) {
  const palette = Array.isArray(barConfig.color_palette) ? barConfig.color_palette : [];
  return palette.length ? palette.map((color) => String(color || "").trim()).filter(Boolean) : ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728"];
}

export function binaryColorPalette(symbolConfig = {}) {
  const palette = Array.isArray(symbolConfig.color_palette) ? symbolConfig.color_palette : [];
  return palette.length ? palette.map((color) => String(color || "").trim()).filter(Boolean) : ["#f8766d", "#d89000", "#39b600", "#00bfc4"];
}

export function binarySymbolShapes(symbolConfig = {}) {
  const shapes = Array.isArray(symbolConfig.shape) ? symbolConfig.shape : [symbolConfig.shape];
  return shapes.map((shape) => String(shape || "").trim().toLowerCase()).filter(Boolean);
}

export function heatmapConfigValue(config = {}, key, fallback) {
  if (Object.hasOwn(config, key)) return config[key];
  return fallback;
}

export function heatmapConfigBoolean(config = {}, key, fallback = false) {
  return parseDatasetBoolean(heatmapConfigValue(config, key, fallback), fallback);
}

export function heatmapConfigNumber(config = {}, key, fallback = 0) {
  const raw = heatmapConfigValue(config, key, fallback);
  if (raw === null || raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export function coloredStripStyle(generalConfig = {}, stripConfig = {}) {
  const styleValue = Object.hasOwn(generalConfig, "strip_style") ? generalConfig.strip_style : "box";
  const normalized = String(styleValue || "box")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  return ["box", "line", "square bracket", "extended square bracket", "curly bracket"].includes(normalized) ? normalized : "box";
}

export function coloredStripStartPosition(generalConfig = {}) {
  return String(generalConfig.start_position || "outside").trim().toLowerCase() === "middle" ? "middle" : "outside";
}
