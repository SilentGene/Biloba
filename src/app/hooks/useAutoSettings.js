import { useEffect } from "react";
import { defaultSettings, symbolRulesForRange } from "../../model/settings.js";
import { nodeLabelSourceHasRange } from "../../model/tree.js";

// Settings that adjust themselves to the tree (legacy styles, branch label value range).
export function useAutoSettings({ displayTree, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, setSettings, settings }) {
  useEffect(() => {
    if (
      settings.rectangularStyle === defaultSettings.rectangularStyle &&
      settings.unrootedStyle === defaultSettings.unrootedStyle
    ) return;
    setSettings((value) => ({
      ...value,
      rectangularStyle: defaultSettings.rectangularStyle,
      unrootedStyle: defaultSettings.unrootedStyle
    }), { preserveDirty: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside App
  }, [settings.rectangularStyle, settings.unrootedStyle]);

  useEffect(() => {
    if (!displayTree) return;
    if (!nodeLabelSourceHasRange(settings.nodeLabelSource)) return;
    const range = nodeLabelRanges[settings.nodeLabelSource] || nodeLabelRange;
    if (!range) return;
    const previousAutoRange = nodeLabelAutoRangeRef.current;
    const isDefaultRange = settings.nodeLabelMin === defaultSettings.nodeLabelMin && settings.nodeLabelMax === defaultSettings.nodeLabelMax;
    const isPreviousAutoRange =
      previousAutoRange?.source === settings.nodeLabelSource &&
      settings.nodeLabelMin === previousAutoRange.min &&
      settings.nodeLabelMax === previousAutoRange.max;
    if (!isDefaultRange && !isPreviousAutoRange) return;
    nodeLabelAutoRangeRef.current = {
      source: settings.nodeLabelSource,
      min: range.min,
      max: range.max
    };
    if (settings.nodeLabelMin === range.min && settings.nodeLabelMax === range.max) return;
    setSettings((value) => {
      if (value.nodeLabelSource !== settings.nodeLabelSource) return value;
      if (value.nodeLabelMin !== settings.nodeLabelMin || value.nodeLabelMax !== settings.nodeLabelMax) return value;
      const currentRules = value.symbolRules?.length ? value.symbolRules : defaultSettings.symbolRules;
      const shouldResetDefaultRule = currentRules.length === 1 &&
        (currentRules[0].min === defaultSettings.symbolRules[0].min || currentRules[0].min === previousAutoRange?.min) &&
        (currentRules[0].max === defaultSettings.symbolRules[0].max || currentRules[0].max === previousAutoRange?.max);
      return {
        ...value,
        nodeLabelMin: range.min,
        nodeLabelMax: range.max,
        ...(shouldResetDefaultRule ? { symbolRules: symbolRulesForRange(range, currentRules) } : {})
      };
    }, { preserveDirty: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside App
  }, [nodeLabelRange, nodeLabelRanges, settings.nodeLabelMax, settings.nodeLabelMin, settings.nodeLabelSource]);
}
