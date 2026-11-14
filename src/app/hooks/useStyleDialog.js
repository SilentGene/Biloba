import { useMemo, useRef, useState } from "react";
import {
  appendManualColoredStripDataset,
  coloredRangeFromDraft,
  coloredStripDatasetFromDraft,
  isManualColoredStripDataset,
  isManualLeafLabelDataset,
  labelStylesWithLeafLabelDraft
} from "../../datasets/manual.js";
import { defaultColoredStripColor, defaultColoredStripWidth } from "../../datasets/config.js";

// The node style dialog's state and its live preview on the canvas.
export function useStyleDialog({ datasets, effectiveColoredRanges, effectiveLabelStyles, settings, tree, visualDatasets }) {
  const [styleDialog, setStyleDialog] = useState(null);

  const coloredStripDraftMemoryRef = useRef({
    color: defaultColoredStripColor,
    marginLeft: 1,
    stripStyle: "box",
    startPosition: "outside",
    showLabels: true,
    labelFontSize: 10,
    labelColor: "#000000",
    labelColorAuto: true,
    labelPosition: "outside",
    labelRotation: 90,
    labelShift: 0,
    stripWidth: defaultColoredStripWidth,
    boxBorderWidth: 1,
    boxBorderColor: "#000000",
    lineWidth: 2
  });

  const liveVisualDatasets = useMemo(() => {
    if (styleDialog?.type !== "strip" || !styleDialog.node || settings.layout === "unrooted") return visualDatasets;
    const manualDataset = datasets.find(isManualColoredStripDataset);
    const liveDataset = manualDataset?.enabled !== false
      ? appendManualColoredStripDataset(manualDataset, styleDialog.node, styleDialog.draft)
      : coloredStripDatasetFromDraft(styleDialog.node, styleDialog.draft, "draft-colored-strip");
    if (!liveDataset) return visualDatasets;
    if (!manualDataset || manualDataset.enabled === false) return [...visualDatasets, liveDataset];
    return visualDatasets.map((dataset) => dataset.id === manualDataset.id ? liveDataset : dataset);
  }, [datasets, settings.layout, styleDialog, visualDatasets]);

  const liveColoredRanges = useMemo(() => {
    if (styleDialog?.type !== "range" || !styleDialog.node) return effectiveColoredRanges;
    const liveRange = coloredRangeFromDraft(styleDialog.node, styleDialog.draft, "draft-colored-range");
    return liveRange ? [...effectiveColoredRanges, liveRange] : effectiveColoredRanges;
  }, [effectiveColoredRanges, styleDialog]);

  // The "Leaf Label" and "Leaf labels" dialogs show its draft on the tree while it is open.
  const liveLabelStyles = useMemo(() => {
    if (styleDialog?.type !== "label" || (styleDialog.kind || "tip") !== "tip" || !styleDialog.node) {
      return effectiveLabelStyles;
    }
    const manualDatasetId = datasets.find(isManualLeafLabelDataset)?.id || null;
    return labelStylesWithLeafLabelDraft(effectiveLabelStyles, styleDialog.node, styleDialog.draft, settings, manualDatasetId, tree);
  }, [datasets, effectiveLabelStyles, settings, styleDialog, tree]);

  return { coloredStripDraftMemoryRef, liveColoredRanges, liveLabelStyles, liveVisualDatasets, setStyleDialog, styleDialog };
}
