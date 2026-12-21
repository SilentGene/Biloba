import { useMemo, useRef, useState } from "react";
import {
  appendManualColoredStripDataset,
  cladeRowTargetId,
  coloredRangeFromDraft,
  coloredStripDatasetFromDraft,
  isManualColoredStripDataset
} from "../../datasets/manual.js";
import { defaultColoredStripColor, defaultColoredStripWidth } from "../../datasets/config.js";
import { cachedNewickTree } from "../../io/newick.js";
import { cladeNamesWithDraft, styleDraftUpdate } from "../../state/styleDraftUpdates.js";

// Dataset ids the preview gives a manual dataset that does not exist yet.
const previewDatasetIds = { node: "draft-manual-node-symbols", branch: "draft-manual-branch-styles", leafLabel: "draft-manual-leaf-labels" };

// The node style dialog's state, and the datasets and clade names the tree is drawn with while it is
// open: the dialog's draft applied as "Apply" would apply it, so every change shows on the tree at
// once. Nothing is recorded until "Apply"; "Cancel" leaves the tree as it was.
export function useStyleDialog({ cladeAnnotations, datasets, newick, settings }) {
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
    labelOffsetX: 0,
    labelOffsetY: 0,
    stripWidth: defaultColoredStripWidth,
    boxBorderWidth: 1,
    boxBorderColor: "#000000",
    lineWidth: 2
  });

  const dialogNode = styleDialog?.node || null;

  // The row id naming the dialog's node by its tips (computed once per dialog, not per keystroke).
  const previewTarget = useMemo(() => {
    if (!dialogNode || !newick) return null;
    try {
      return cladeRowTargetId(cachedNewickTree(newick), dialogNode);
    } catch {
      return dialogNode.id;
    }
  }, [dialogNode, newick]);

  const previewDatasets = useMemo(() => {
    if (!styleDialog || !previewTarget) return null;
    const update = styleDraftUpdate(styleDialog, styleDialog.draft || {}, { target: previewTarget, settings, ids: previewDatasetIds });
    // Clade names are previewed separately (below), so no tree tabs are passed.
    return update ? update({ datasets, treeTabs: [], activeTreeId: null }).datasets : null;
  }, [datasets, previewTarget, settings, styleDialog]);

  const previewCladeAnnotations = useMemo(() => (
    styleDialog?.type === "clade-text" && dialogNode
      ? cladeNamesWithDraft(cladeAnnotations, dialogNode, styleDialog.draft?.text)
      : null
  ), [cladeAnnotations, dialogNode, styleDialog]);

  return {
    coloredStripDraftMemoryRef, previewCladeAnnotations, previewDatasets, setStyleDialog, styleDialog
  };
}

// The "Create colored range" and "Create colored strip" dialogs' drafts on the canvas: the new range
// or strip is drawn next to the existing ones.
export function useStyleDialogLiveItems({ datasets, effectiveColoredRanges, settings, styleDialog, visualDatasets }) {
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

  return { liveColoredRanges, liveVisualDatasets };
}
