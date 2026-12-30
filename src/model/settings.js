import { msg } from "../i18nCore.js";
export const fontOptions = ["Arial", "Inter", "Segoe UI", "Helvetica", "Georgia", "Times New Roman", "Courier New"].map((font) => ({
  value: font,
  label: font
}));

export const labelSourceOptions = [
  { value: "bootstrap", label: msg("Bootstrap") },
  { value: "sh-alrt", label: msg("SH-aLRT") },
  { value: "original", label: msg("Original label") },
  { value: "node-id", label: msg("Node ID") },
  { value: "branch-length", label: msg("Branch length") },
  // Only for time trees (model/timeTree.js).
  { value: "node-age", label: msg("Node age") },
  { value: "age-interval", label: msg("Age interval") }
];

export const nodeLabelStyleOptions = [
  { value: "text", label: msg("Text") },
  { value: "symbol", label: msg("Symbol") },
  { value: "different-symbols", label: msg("Different symbols") }
];

export const symbolShapeOptions = [
  { value: "circle", label: msg("Circle") },
  { value: "triangle", label: msg("Triangle") },
  { value: "star", label: msg("Star") },
  { value: "rectangle", label: msg("Rectangle") }
];

export const bootstrapSymbolPresets = [
  {
    value: "0~70~90~100",
    label: "0~70~90~100",
    rules: [
      { min: 0, max: 70, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 71, max: 90, shape: "circle", fillColor: "#828282", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 91, max: 100, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  },
  {
    value: "70~90~100",
    label: "70~90~100",
    rules: [
      { min: 71, max: 90, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 91, max: 100, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  },
  {
    value: "70~90~100~100",
    label: "70~90~100~100",
    rules: [
      { min: 71, max: 90, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 91, max: 99, shape: "circle", fillColor: "#828282", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 100, max: 100, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  }
];

// The same presets for probabilities (0 to 1: BEAST posterior, MrBayes prob). Rules are tried in
// order and the first that holds a value wins, so a value on a boundary takes the lower rule.
export const probabilitySymbolPresets = [
  {
    value: "0~0.7~0.9~1",
    label: "0~0.7~0.9~1",
    rules: [
      { min: 0, max: 0.7, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 0.7, max: 0.9, shape: "circle", fillColor: "#828282", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 0.9, max: 1, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  },
  {
    value: "0.7~0.9~1",
    label: "0.7~0.9~1",
    rules: [
      { min: 0.7, max: 0.9, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 0.9, max: 1, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  },
  {
    value: "0.7~0.9~1~1",
    label: "0.7~0.9~1~1",
    rules: [
      { min: 0.7, max: 0.9, shape: "circle", fillColor: "#e4e4e4", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 0.9, max: 0.9999, shape: "circle", fillColor: "#828282", borderColor: "#000000", borderWidth: 1, size: 4 },
      { min: 1, max: 1, shape: "circle", fillColor: "#000000", borderColor: "#000000", borderWidth: 1, size: 4 }
    ]
  }
];

/**
 * The symbol presets that fit a tree's support values: the probability ones when every value is
 * between 0 and 1.
 * @param {{ values?: number[], max?: number }} [range]
 */
export function symbolPresetsForRange(range) {
  return range?.values?.length && range.max <= 1 ? probabilitySymbolPresets : bootstrapSymbolPresets;
}

export const defaultTipLabelSize = 12;

export const defaultBranchLabelSize = 10;

export const defaultSettings = {
  // Where the tree was shown when the project was saved: the pan offset in canvas pixels (as the
  // legends' x and y) and the zoom. null: fit the tree to the canvas when it is opened.
  treeX: null,
  treeY: null,
  treeZoom: null,
  layout: "rectangular",
  layoutScaleX: 1,
  layoutScaleY: 1,
  radialRotation: 40,
  radialArc: 350,
  radialClockwise: true,
  boardRotation: 0,
  rectangularRotation: 0,
  rectangularStyle: "rectangular",
  rectangularLayoutStyle: "normal",
  collapsedStyle: "normal",
  invertTree: false,
  // The short line before the root of a rooted tree (rectangular layout).
  showRootBranch: true,
  unrootedRotation: 0,
  unrootedStyle: "equal-angle",
  useBranchLengths: true,
  labelSize: defaultTipLabelSize,
  labelFont: "Arial",
  labelColor: "#000000",
  labelShift: 0,
  alignTips: true,
  branchColor: "#000000",
  branchWidth: 1,
  guideColor: "#5b5b5b",
  guideWidth: 0.5,
  leafSorting: "sorted",
  ringGap: 13,
  showScale: true,
  // Draw the project notes in the canvas's bottom-left corner (Notes switch in the left sidebar).
  showNotes: false,
  scaleBarValue: null,
  showLabels: true,
  // Circular and unrooted, above tipLabelSamplingThreshold tips: show only every n-th tip label (see tipLabelSamplingInfo).
  sampleTipLabels: true,
  showBootstrap: true,
  nodeLabelSource: "bootstrap",
  nodeLabelStyle: "text",
  nodeLabelMin: 0,
  nodeLabelMax: 100,
  nodeLabelColor: "#000000",
  nodeLabelSize: defaultBranchLabelSize,
  nodeLabelPosition: 50,
  // Moves branch labels across their branch, in px; positive is up (towards the top of the text).
  nodeLabelOffset: 0,
  // Decimal places of numeric branch labels; null: branch lengths with 4, node ages with up to 4 significant digits, support values as written.
  nodeLabelDecimals: null,
  symbolShape: "circle",
  symbolFillColor: "#A1A1A1",
  symbolBorderColor: "#000000",
  symbolBorderWidth: 1,
  symbolSize: 4,
  symbolRules: [
    { id: "rule-default", min: 0, max: 100, shape: "circle", fillColor: "#A1A1A1", borderColor: "#000000", borderWidth: 1, size: 4 }
  ],
  showLeafSymbol: true,
  leafSymbolShape: "circle",
  leafSymbolFillColor: "#000000",
  leafSymbolBorderColor: "#000000",
  leafSymbolBorderWidth: 0,
  leafSymbolSize: 2,
  showInternalSymbol: false,
  internalSymbolShape: "circle",
  internalSymbolFillColor: "#000000",
  internalSymbolBorderColor: "#000000",
  internalSymbolBorderWidth: 0,
  internalSymbolSize: 2,
  // Time trees (model/timeTree.js): whether branch lengths are time ("auto": when the tree has node
  // age intervals or is ultrametric; "yes" / "no"), and how node ages are shown: multiplied by
  // timeScaleFactor, or scaled so the root's age (counted from the youngest tip) is timeRootAge,
  // then counted from timeOffset as ages before present ("age") or as dates ("date").
  branchLengthsAreTime: "auto",
  timeScaleMode: "factor",
  timeScaleFactor: 1,
  timeRootAge: null,
  timeDirection: "age",
  timeOffset: 0,
  timeUnit: "",
  // The time axis (model/timeAxis.js; a distance ruler for trees that are not time trees) and the
  // grid drawn from its ticks across the tree. Interval and decimals null: chosen automatically.
  showTimeAxis: false,
  timeAxisPosition: "below",
  timeAxisInterval: null,
  timeAxisMinorTicks: 0,
  timeAxisFontSize: 10,
  timeAxisColor: "#000000",
  timeAxisLineWidth: 1,
  timeAxisDecimals: null,
  timeAxisTitle: "",
  showTimeGrid: true,
  timeGridColor: "#d9d9d9",
  timeGridWidth: 0.8,
  // "solid", "dashed" or "bands" (every other interval between labelled ticks shaded, with solid lines).
  timeGridStyle: "solid",
  timeGridMinor: false,
  // Node bars of time trees: the age interval attribute ("" = the tree's default, see
  // model/timeTree.js), tips too or not, bar or error bar, and their look.
  showNodeBars: false,
  nodeBarSource: "",
  nodeBarTips: false,
  nodeBarStyle: "bar",
  nodeBarColor: "#336633",
  nodeBarOpacity: 0.35,
  nodeBarThickness: 8,
  nodeBarBorderColor: "#336633",
  nodeBarBorderWidth: 0,
  background: "#ffffff"
};

export function createDefaultSettings() {
  return {
    ...defaultSettings,
    symbolRules: defaultSettings.symbolRules.map((rule) => ({ ...rule }))
  };
}

export function symbolRulesForRange(range, currentRules = defaultSettings.symbolRules) {
  const baseRule = currentRules?.[0] || defaultSettings.symbolRules[0];
  return [{ ...baseRule, id: baseRule.id || "rule-default", min: range.min, max: range.max }];
}

export const layoutOptions = [
  { id: "rectangular", label: msg("Rectangular"), hint: msg("Horizontal branches"), iconSrc: "./layout-icons/Rectangular.svg" },
  { id: "radial", label: msg("Circular"), hint: msg("Circular tree"), iconSrc: "./layout-icons/Radial.svg" },
  { id: "unrooted", label: msg("Unrooted"), hint: msg("Free topology"), iconSrc: "./layout-icons/Unrooted.svg" }
];

const tipLabelSamplingThreshold = 5000;
const maxSampledTipLabels = 96;

// Null where every label is drawn. The rectangular layout draws only the rows in view, so it needs
// no sampling; around a circle all labels are in view, at as many angles.
export function tipLabelSamplingInfo(leafCount, layout = "rectangular") {
  if (layout === "rectangular" || !Number.isFinite(leafCount) || leafCount <= tipLabelSamplingThreshold) return null;
  const every = Math.ceil(leafCount / maxSampledTipLabels);
  return {
    leafCount,
    every,
    visibleCount: Math.ceil(leafCount / every)
  };
}

export function autoTipLabelSizeForLayout(layout, leafCount, arc = 360, scale = 1) {
  if (layout === "rectangular") return defaultTipLabelSize;
  const visibleLeaves = Math.max(2, Number.isFinite(leafCount) ? leafCount : 2);
  const span = Math.max(10, Math.min(360, Number.isFinite(arc) ? arc : 360));
  const endpointAdjustment = span === 360 ? 0 : 1;
  const angularGap = span / Math.max(1, visibleLeaves - endpointAdjustment);
  const localRadialFontBase = 320;
  const size = Math.floor((localRadialFontBase * Math.tan((angularGap * Math.PI) / 180) * Math.max(scale, 0.000001)) / 2);
  return Math.max(6, Math.min(defaultTipLabelSize, size));
}

export function isAutoTipLabelSize(value, layout, leafCount, arc, scale) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return true;
  const autoSize = autoTipLabelSizeForLayout(layout, leafCount, arc, scale);
  return Math.abs(numericValue - defaultTipLabelSize) < 0.5 || Math.abs(numericValue - autoSize) < 0.5;
}

export function mergeSettings(settings = {}) {
  return {
    ...createDefaultSettings(),
    ...settings,
    symbolRules: (settings.symbolRules || defaultSettings.symbolRules).map((rule) => ({ ...rule })),
    rectangularStyle: defaultSettings.rectangularStyle,
    rectangularLayoutStyle: ["slanted", "rounded"].includes(settings.rectangularLayoutStyle) ? settings.rectangularLayoutStyle : "normal",
    unrootedStyle: defaultSettings.unrootedStyle,
    collapsedStyle: settings.collapsedStyle === "isosceles" ? "isosceles" : defaultSettings.collapsedStyle,
    branchLengthsAreTime: oneOf(settings.branchLengthsAreTime, ["auto", "yes", "no"]),
    timeScaleMode: oneOf(settings.timeScaleMode, ["factor", "root-age"]),
    timeDirection: oneOf(settings.timeDirection, ["age", "date"]),
    timeAxisPosition: oneOf(settings.timeAxisPosition, ["below", "above"]),
    timeGridStyle: oneOf(settings.timeGridStyle, ["solid", "dashed", "bands"]),
    nodeBarStyle: oneOf(settings.nodeBarStyle, ["bar", "error-bar"])
  };
}

// The value if it is one of the allowed ones, else the first (the default).
function oneOf(value, allowed) {
  return allowed.includes(value) ? value : allowed[0];
}
