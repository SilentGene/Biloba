import {
  appendManualColoredRangeDataset,
  appendManualColoredStripDataset,
  coloredRangeFromDraft,
  isManualColoredRangeDataset,
  isManualColoredStripDataset,
  cladeRowTargetId,
  isManualLeafLabelDataset,
  leafLabelRowFromDraft,
  leafLabelTextRow,
  manualColoredRangeDatasetName,
  manualColoredStripDatasetName,
  manualLeafLabelDatasetName,
  manualLeafLabelRowForTip,
  withManualLeafLabelEdits
} from "../../datasets/manual.js";
import { coerceNumber } from "../../utils/numbers.js";
import { colorToHex } from "../../utils/color.js";
import { normalizeColoredRanges } from "../../model/styles.js";
import { upsertScopedStyle } from "../../model/labelReplace.js";

// Applying the node style dialog's drafts (ranges, strips, branches, labels, nodes).
export function useStyleDrafts({
  coloredRanges, coloredStripDraftMemoryRef, datasets, setBranchStyles, setColoredRanges,
  setDatasets, setNodeStyles, setSelectedDataset, setStatus, setStyleDialog,
  settings, styleDialog, tree, updateEditor
}) {
  function applyRangeDraft(draft) {
    if (!styleDialog?.node) return;
    const range = coloredRangeFromDraft(styleDialog.node, draft);
    if (!range) return;
    const manualDataset = datasets.find(isManualColoredRangeDataset);
    const dataset = appendManualColoredRangeDataset(manualDataset, range);
    if (!dataset) return;
    setColoredRanges((items) => [
      ...items,
      ...normalizeColoredRanges([{
        ...range,
        sourceDatasetId: dataset.id,
        sourceDatasetType: "COLORED_RANGE"
      }])
    ]);
    setDatasets((items) => {
      const target = items.find(isManualColoredRangeDataset);
      if (!target) return [...items, dataset];
      const updated = appendManualColoredRangeDataset(target, range);
      return items.map((item) => item.id === target.id ? updated : item);
    });
    setSelectedDataset(dataset.id);
    setStatus(`Added colored range ${range.label} to ${manualColoredRangeDatasetName}`);
    setStyleDialog(null);
  }

  function applyColoredStripDraft(draft) {
    if (!styleDialog?.node) return;
    const manualDataset = datasets.find(isManualColoredStripDataset);
    const dataset = appendManualColoredStripDataset(manualDataset, styleDialog.node, draft);
    if (!dataset) return;
    const { label: _stripLabel, ...rememberedDraft } = draft;
    coloredStripDraftMemoryRef.current = rememberedDraft;
    setDatasets((items) => {
      const target = items.find(isManualColoredStripDataset);
      if (!target) return [...items, dataset];
      const updated = appendManualColoredStripDataset(target, styleDialog.node, draft);
      return items.map((item) => item.id === target.id ? updated : item);
    });
    setSelectedDataset(dataset.id);
    setStatus(`Added colored strip ${dataset.rows.at(-1)?.label || "strip"} to ${manualColoredStripDatasetName}`);
    setStyleDialog(null);
  }

  function addNodeToColoredRange(rangeId, node) {
    setColoredRanges((items) => items.map((item) => (
      item.id === rangeId
        ? { ...item, nodeIds: [...new Set([...(item.nodeIds || []), node.id])] }
        : item
    )));
    const range = coloredRanges.find((item) => item.id === rangeId);
    setStatus(`Added ${node.name || node.id} to ${range?.label || "colored range"}`);
  }

  function applyBranchDraft(draft) {
    if (!styleDialog?.node) return;
    const style = {
      nodeId: styleDialog.node.id,
      scope: styleDialog.scope,
      color: colorToHex(draft.color, settings.branchColor),
      lineStyle: draft.lineStyle,
      widthFactor: coerceNumber(draft.widthFactor, 1)
    };
    setBranchStyles((items) => upsertScopedStyle(items, style));
    setStatus(`Updated branches for ${styleDialog.scope === "clade" ? "clade" : "node"} ${styleDialog.node.name || styleDialog.node.id}`);
    setStyleDialog(null);
  }

  // Every "Leaf Label" / "Leaf labels" / "Edit leaf text" edit goes into the "Manual leaf labels"
  // leaf_label dataset (created on first use): one row per tip, or per clade for "Leaf labels".
  // One editor update, so the labels and the dataset rows are undone together.
  function applyLabelDraft(draft) {
    const node = styleDialog?.node;
    if (!node) return;
    const manualDataset = datasets.find(isManualLeafLabelDataset);
    const isClade = styleDialog.scope === "clade";
    let edit;
    let dropOwnStyles = false;
    if (styleDialog.type === "text-only") {
      const existing = manualLeafLabelRowForTip(manualDataset, node);
      edit = { node, row: leafLabelTextRow(node, existing, typeof draft.text === "string" ? draft.text : "") };
    } else if (isClade) {
      edit = { node, row: leafLabelRowFromDraft(node, draft, settings, tree ? cladeRowTargetId(tree, node) : node.id) };
    } else {
      edit = { node, row: leafLabelRowFromDraft(node, draft, settings) };
      // The dialog sets the tip's whole label look, so it replaces earlier hand-made styles of this tip.
      dropOwnStyles = true;
    }
    const datasetId = manualDataset?.id || crypto.randomUUID();
    updateEditor((present) => withManualLeafLabelEdits(present, [edit], { tree, settings, dropOwnStyles, datasetId }));
    if (edit.row || manualDataset) setSelectedDataset(datasetId);
    setStatus(isClade
      ? `Updated leaf labels of clade ${node.name || node.id} in ${manualLeafLabelDatasetName}`
      : `Updated leaf label ${node.name || node.id} in ${manualLeafLabelDatasetName}`);
    setStyleDialog(null);
  }

  function applyNodeDraft(draft) {
    if (!styleDialog?.node) return;
    const style = {
      nodeId: styleDialog.node.id,
      scope: styleDialog.scope,
      shape: draft.shape || "circle",
      fillColor: colorToHex(draft.fillColor, "#000000"),
      borderColor: colorToHex(draft.borderColor, "#000000"),
      borderWidth: coerceNumber(draft.borderWidth, 0),
      size: coerceNumber(draft.size, 2)
    };
    setNodeStyles((items) => upsertScopedStyle(items, style));
    setStatus(`Updated node style for ${styleDialog.scope === "clade" ? "clade" : "node"} ${styleDialog.node.name || styleDialog.node.id}`);
    setStyleDialog(null);
  }

  return {
    addNodeToColoredRange, applyBranchDraft, applyColoredStripDraft, applyLabelDraft, applyNodeDraft,
    applyRangeDraft
  };
}
