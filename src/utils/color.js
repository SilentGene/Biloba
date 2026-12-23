import { clampNumber } from "./numbers.js";

export const DS_SCALE_CATEGORY10_COLORS = [
  "#000000",
  "#FFFFFF",
  "#1f77b4",
  "#ff7f0e",
  "#2ca02c",
  "#d62728",
  "#9467bd",
  "#8c564b",
  "#e377c2",
  "#7f7f7f",
  "#bcbd22",
  "#17becf",
  "#AEC7E8",
  "#FFBB78",
  "#98DF8A",
  "#FF9896"
];

export function colorToHex(value, fallback = "#000000") {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  if (typeof value.toHexString === "function") return value.toHexString();
  return fallback;
}

export function colorToRgba(value, opacity, fallback = "#000000") {
  const hex = colorToHex(value, fallback).trim();
  const normalized = hex.startsWith("#") ? hex.slice(1) : hex;
  const expanded = normalized.length === 3
    ? normalized.split("").map((digit) => digit + digit).join("")
    : normalized;
  if (!/^[\da-f]{6}$/i.test(expanded)) return hex;
  const red = Number.parseInt(expanded.slice(0, 2), 16);
  const green = Number.parseInt(expanded.slice(2, 4), 16);
  const blue = Number.parseInt(expanded.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${clampNumber(opacity, 0, 1, 1)})`;
}

export function colorToRgb(value, fallback = "#000000") {
  const hex = colorToHex(value, fallback).trim();
  const normalized = hex.startsWith("#") ? hex.slice(1) : hex;
  const expanded = normalized.length === 3
    ? normalized.split("").map((digit) => digit + digit).join("")
    : normalized;
  if (!/^[\da-f]{6}$/i.test(expanded)) return colorToRgb(fallback, "#000000");
  return {
    red: Number.parseInt(expanded.slice(0, 2), 16),
    green: Number.parseInt(expanded.slice(2, 4), 16),
    blue: Number.parseInt(expanded.slice(4, 6), 16)
  };
}

export function rgbToHex({ red, green, blue }) {
  return `#${[red, green, blue].map((value) => clampNumber(Math.round(value), 0, 255, 0).toString(16).padStart(2, "0")).join("")}`;
}

export function mixColors(left, right, ratio) {
  const a = colorToRgb(left);
  const b = colorToRgb(right);
  const t = clampNumber(ratio, 0, 1, 0);
  return rgbToHex({
    red: a.red + (b.red - a.red) * t,
    green: a.green + (b.green - a.green) * t,
    blue: a.blue + (b.blue - a.blue) * t
  });
}

// Category colors: the color picker's preset (without black and white) or a color-blind-safe set
// (Okabe and Ito); past their end, hues a golden angle apart.
export const categoryPalettes = {
  preset: DS_SCALE_CATEGORY10_COLORS.slice(2),
  colorBlind: ["#E69F00", "#56B4E9", "#009E73", "#F0E442", "#0072B2", "#D55E00", "#CC79A7", "#000000"]
};

function hslHex(hue, saturation, lightness) {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function paletteColor(palette, index) {
  if (index < palette.length) return palette[index];
  const extra = index - palette.length;
  return hslHex((extra * 137.508) % 360, 0.62, extra % 2 ? 0.43 : 0.57);
}
