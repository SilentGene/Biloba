import {
  appendManualColoredRangeDataset,
  appendManualColoredStripDataset,
  coloredRangeFromDraft,
  isManualColoredRangeDataset,
  isManualColoredStripDataset,
  cladeRowTargetId,
  isManualLeafLabelDataset,
  manualBranchStyleDatasetName,
  manualColoredRangeDatasetName,
  manualColoredStripDatasetName,
  manualLeafLabelDatasetName,
  manualNodeSymbolDatasetName,
  withColoredRangeRowForNode
} from "../../datasets/manual.js";
import { styleDraftUpdate } from "../../state/styleDraftUpdates.js";
import { t } from "../../i18nCore.js";

// Applying the node style dialog's drafts (ranges, strips, branches, labels, nodes, clade names).
// Every style goes into a dataset, with the node named by its tips, so it applies to every tree of
// the file and survives rerooting.
export function useStyleDrafts({
  coloredStripDraftMemoryRef, datasets, effectiveColoredRanges, setDatasets, setSelectedDataset,
  setStatus, setStyleDialog, settings, styleDialog, tree, updateEditor
}) {
  const rowTarget = (node) => (tree ? cladeRowTargetId(tree, node) : node.id);

  function applyRangeDraft(draft) {
    if (!styleDialog?.node) return;
    const range = coloredRangeFromDraft(styleDialog.node, draft);
    if (!range) return;
    const targetId = rowTarget(styleDialog.node);
    const manualDataset = datasets.find(isManualColoredRangeDataset);
    const dataset = appendManualColoredRangeDataset(manualDataset, range, targetId);
    if (!dataset) return;
    setDatasets((items) => {
      const target = items.find(isManualColoredRangeDataset);
      if (!target) return [...items, dataset];
      const updated = appendManualColoredRangeDataset(target, range, targetId);
      return items.map((item) => item.id === target.id ? updated : item);
    });
    setSelectedDataset(dataset.id);
    setStatus(t("Added colored range {label} to {dataset}", { label: range.label, dataset: manualColoredRangeDatasetName }));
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
    setStatus(t("Added colored strip {label} to {dataset}", { label: dataset.rows.at(-1)?.label || t("strip"), dataset: manualColoredStripDatasetName }));
    setStyleDialog(null);
  }

  // The range's dataset gets a row for the node (the dataset is what is shown and saved).
  function addNodeToColoredRange(rangeId, node) {
    const range = effectiveColoredRanges.find((item) => item.id === rangeId);
    if (!range?.sourceDatasetId) return;
    setDatasets((items) => items.map((item) => (
      item.id === range.sourceDatasetId
        ? withColoredRangeRowForNode(item, range.sourceRowIndex, rowTarget(node)) || item
        : item
    )));
    setStatus(t("Added {name} to {range}", { name: node.name || node.id, range: range.label || t("colored range") }));
  }

  // Branch, node symbol, leaf label, text and clade name dialogs: the same update the tree shows
  // while the dialog is open (styleDraftUpdate), recorded as one undo step.
  function applyEditorDraft(draft, onUpdate = undefined) {
    const node = styleDialog?.node;
    if (!node) return null;
    const ids = { node: crypto.randomUUID(), branch: crypto.randomUUID(), leafLabel: crypto.randomUUID() };
    const update = styleDraftUpdate(styleDialog, draft, { target: rowTarget(node), settings, ids });
    if (!update) return null;
    onUpdate?.(update, ids);
    updateEditor(update);
    setStyleDialog(null);
    return node;
  }

  function applyBranchDraft(draft) {
    const scope = styleDialog?.scope === "clade" ? "clade" : "node";
    const node = applyEditorDraft(draft);
    if (node) setStatus((scope === "clade"
      ? t("Updated branches for clade {name} in {dataset}", { name: node.name || node.id, dataset: manualBranchStyleDatasetName })
      : t("Updated branches for node {name} in {dataset}", { name: node.name || node.id, dataset: manualBranchStyleDatasetName })));
  }

  function applyLabelDraft(draft) {
    const isClade = styleDialog?.scope === "clade";
    // The "Manual leaf labels" dataset is selected when it exists after the edit.
    const node = applyEditorDraft(draft, (update) => {
      const dataset = update({ datasets, treeTabs: [], activeTreeId: null }).datasets.find(isManualLeafLabelDataset);
      if (dataset) setSelectedDataset(dataset.id);
    });
    if (!node) return;
    setStatus(isClade
      ? t("Updated leaf labels of clade {name} in {dataset}", { name: node.name || node.id, dataset: manualLeafLabelDatasetName })
      : t("Updated leaf label {name} in {dataset}", { name: node.name || node.id, dataset: manualLeafLabelDatasetName }));
  }

  function applyNodeDraft(draft) {
    const scope = styleDialog?.scope === "clade" ? "clade" : "node";
    const node = applyEditorDraft(draft);
    if (node) setStatus((scope === "clade"
      ? t("Updated node style for clade {name} in {dataset}", { name: node.name || node.id, dataset: manualNodeSymbolDatasetName })
      : t("Updated node style for node {name} in {dataset}", { name: node.name || node.id, dataset: manualNodeSymbolDatasetName })));
  }

  function applyCladeTextDraft(draft) {
    if (applyEditorDraft(draft)) setStatus(t("Updated collapsed triangle"));
  }

  return {
    addNodeToColoredRange, applyBranchDraft, applyCladeTextDraft, applyColoredStripDraft, applyLabelDraft,
    applyNodeDraft, applyRangeDraft
  };
}
