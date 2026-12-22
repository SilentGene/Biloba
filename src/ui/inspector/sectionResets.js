import { defaultSettings, symbolRulesForRange } from "../../model/settings.js";

const timeTreeSettingKeys = [
  "branchLengthsAreTime", "timeScaleMode", "timeScaleFactor", "timeRootAge", "timeDirection",
  "timeOffset", "timeUnit", "showTimeAxis", "timeAxisPosition", "timeAxisInterval",
  "timeAxisMinorTicks", "timeAxisFontSize", "timeAxisColor", "timeAxisLineWidth", "timeAxisDecimals",
  "timeAxisTitle", "showTimeGrid", "timeGridColor", "timeGridWidth", "timeGridStyle",
  "timeGridMinor", "showNodeBars", "nodeBarSource", "nodeBarTips", "nodeBarStyle",
  "nodeBarColor", "nodeBarOpacity", "nodeBarThickness", "nodeBarBorderColor", "nodeBarBorderWidth"
];

// What each appearance section's reset button puts back to its default.
export function createSectionResets({ nodeLabelRange, nodeLabelRanges, update }) {
  const resetLayout = () => update({
    layoutScaleX: defaultSettings.layoutScaleX,
    layoutScaleY: defaultSettings.layoutScaleY,
    radialRotation: defaultSettings.radialRotation,
    radialArc: defaultSettings.radialArc,
    radialClockwise: defaultSettings.radialClockwise,
    boardRotation: defaultSettings.boardRotation,
    rectangularRotation: defaultSettings.rectangularRotation,
    rectangularStyle: defaultSettings.rectangularStyle,
    rectangularLayoutStyle: defaultSettings.rectangularLayoutStyle,
    collapsedStyle: defaultSettings.collapsedStyle,
    invertTree: defaultSettings.invertTree,
    showRootBranch: defaultSettings.showRootBranch,
    unrootedRotation: defaultSettings.unrootedRotation,
    unrootedStyle: defaultSettings.unrootedStyle,
    useBranchLengths: defaultSettings.useBranchLengths
  });

  const resetTipLabels = () => update({
    showLabels: defaultSettings.showLabels,
    sampleTipLabels: defaultSettings.sampleTipLabels,
    alignTips: defaultSettings.alignTips,
    labelFont: defaultSettings.labelFont,
    labelSize: defaultSettings.labelSize,
    labelColor: defaultSettings.labelColor,
    labelShift: defaultSettings.labelShift,
    guideColor: defaultSettings.guideColor,
    guideWidth: defaultSettings.guideWidth
  });

  const resetBranches = () => update({
    branchColor: defaultSettings.branchColor,
    branchWidth: defaultSettings.branchWidth,
    leafSorting: defaultSettings.leafSorting
  });

  const resetBranchLabels = () => {
    const range = nodeLabelRanges?.[defaultSettings.nodeLabelSource] || nodeLabelRange || {
      min: defaultSettings.nodeLabelMin,
      max: defaultSettings.nodeLabelMax
    };
    update({
      showBootstrap: defaultSettings.showBootstrap,
      nodeLabelSource: defaultSettings.nodeLabelSource,
      nodeLabelStyle: defaultSettings.nodeLabelStyle,
      nodeLabelMin: range.min,
      nodeLabelMax: range.max,
      nodeLabelColor: defaultSettings.nodeLabelColor,
      nodeLabelSize: defaultSettings.nodeLabelSize,
      nodeLabelPosition: defaultSettings.nodeLabelPosition,
      nodeLabelOffset: defaultSettings.nodeLabelOffset,
      nodeLabelDecimals: defaultSettings.nodeLabelDecimals,
      symbolShape: defaultSettings.symbolShape,
      symbolFillColor: defaultSettings.symbolFillColor,
      symbolBorderColor: defaultSettings.symbolBorderColor,
      symbolBorderWidth: defaultSettings.symbolBorderWidth,
      symbolSize: defaultSettings.symbolSize,
      symbolRules: symbolRulesForRange(range, defaultSettings.symbolRules)
    });
  };

  const resetNodeSymbols = () => update({
    showLeafSymbol: defaultSettings.showLeafSymbol,
    leafSymbolShape: defaultSettings.leafSymbolShape,
    leafSymbolFillColor: defaultSettings.leafSymbolFillColor,
    leafSymbolBorderColor: defaultSettings.leafSymbolBorderColor,
    leafSymbolBorderWidth: defaultSettings.leafSymbolBorderWidth,
    leafSymbolSize: defaultSettings.leafSymbolSize,
    showInternalSymbol: defaultSettings.showInternalSymbol,
    internalSymbolShape: defaultSettings.internalSymbolShape,
    internalSymbolFillColor: defaultSettings.internalSymbolFillColor,
    internalSymbolBorderColor: defaultSettings.internalSymbolBorderColor,
    internalSymbolBorderWidth: defaultSettings.internalSymbolBorderWidth,
    internalSymbolSize: defaultSettings.internalSymbolSize
  });

  // Everything of the Time Tree section, the axis and grid included.
  const resetTimeTree = () => update(Object.fromEntries(timeTreeSettingKeys.map((key) => [key, defaultSettings[key]])));

  return { resetBranchLabels, resetBranches, resetLayout, resetNodeSymbols, resetTimeTree, resetTipLabels };
}
