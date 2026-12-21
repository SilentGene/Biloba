import { useMemo, useState } from "react";
import { datasetEditableText, datasetWithEditedText } from "../../datasets/editing.js";
import { datasetTypeColor, describeDataset } from "../../datasets/parse.js";
import { styleDatasetTypes } from "../../datasets/effects.js";
import { emptySheet, newDatasetText, rowIsEmpty, sheetToText } from "../../datasets/sheetModel.js";
import { sheetSchema } from "../../datasets/columnSchema.js";
import { msg, t } from "../../i18nCore.js";
import { collectLeaves } from "../../model/tree.js";
import { announceAppliedDataset } from "./useDatasetSourceEditor.js";

// A draft dataset the table editor shows on the tree while it is edited. It is only drawn: it
// never enters the file's state, its undo history or a saved file. `datasets` with the draft in
// place of the dataset of the same id (or added at the end, for a new one).
export function useDatasetPreview(datasets) {
  const [datasetPreview, setDatasetPreview] = useState(null);
  const shownDatasets = useMemo(() => {
    if (!datasetPreview) return datasets;
    if (!datasets.some((item) => item.id === datasetPreview.id)) return [...datasets, datasetPreview];
    return datasets.map((item) => item.id === datasetPreview.id ? datasetPreview : item);
  }, [datasetPreview, datasets]);
  return { datasetPreview, setDatasetPreview, shownDatasets };
}

// The shown tree's tip names, offered in the table's id column.
export function useTipNames(tree) {
  return useMemo(() => {
    if (!tree) return [];
    return [...new Set(collectLeaves(tree).map((leaf) => leaf.name).filter(Boolean))];
  }, [tree]);
}

// Datasets whose type the table edits (an alignment is FASTA text, not a table).
export function datasetHasTable(dataset) {
  return Boolean(dataset && sheetSchema(String(dataset.type).toLowerCase()));
}

/**
 * The tables: the table of a dataset in its settings window, applied as it is edited
 * (applyDatasetTable), and the window that makes a new dataset from a table, with the
 * "New dataset" type chooser.
 * sheetDialog: { key, fileId, root, name, initialSheet }
 */
export function useDatasetSheet({
  activeFileId, datasets, setDatasetPreview, setDatasets, setSelectedDataset, setStatus, summarizeDatasetMatches,
  tree, updateEditor
}) {
  const [sheetDialog, setSheetDialog] = useState(null);
  const [newDatasetOpen, setNewDatasetOpen] = useState(false);

  function openNewDatasetSheet(root, name) {
    setNewDatasetOpen(false);
    setSheetDialog({ key: crypto.randomUUID(), fileId: activeFileId, root, name, initialSheet: emptySheet(root) });
  }

  function closeDatasetSheet() {
    setSheetDialog(null);
    setDatasetPreview(null);
  }

  const stale = Boolean(sheetDialog && sheetDialog.fileId !== activeFileId);

  // The draft as a dataset, for the preview: `{ dataset }`, or `{ error }`.
  function sheetDraftDataset(sheet, dialog = sheetDialog) {
    try {
      const text = newDatasetText(sheet, dialog.name);
      const info = describeDataset(text);
      return { dataset: { id: `sheet-preview-${dialog.key}`, name: dialog.name, enabled: true, sourceContent: text, ...info, color: datasetTypeColor(info.type, datasets.length) } };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Applies the table. Returns "" when done, else what went wrong.
   * @param {any} sheet
   */
  function applyDatasetSheet(sheet) {
    const dialog = sheetDialog;
    if (!dialog) return "";
    if (stale) return t("Switch back to the file of this table to apply it");
    try {
      if (!sheet.rows.some((row) => !rowIsEmpty(row))) return t("Enter at least one row");
      const text = newDatasetText(sheet, dialog.name);
      const info = describeDataset(text);
      const stylesTree = styleDatasetTypes.includes(info.type);
      if (stylesTree && !tree) return t("Open a tree before applying a {type} dataset", { type: info.type });
      const dataset = { id: crypto.randomUUID(), name: dialog.name, enabled: true, sourceContent: text, ...info };
      dataset.color = dataset.color || datasetTypeColor(dataset.type, datasets.length);
      const match = summarizeDatasetMatches(dataset);
      Object.assign(dataset, { matched: match.matched, skipped: match.unmatched, unmatchedRows: match.unmatchedRows });
      setDatasets((items) => [...items, dataset]);
      setSelectedDataset(dataset.id);
      announceAppliedDataset(dataset, stylesTree ? match : null, setStatus, msg("Added dataset {name}"));
      setSheetDialog(null);
      setDatasetPreview(null);
      return "";
    } catch (error) {
      return error.message;
    }
  }

  /**
   * The table of a dataset in its settings window, written into the dataset (one undo step).
   * Only the data block of the dataset's text as it is now changes, so its settings stay.
   * Returns the dataset's text afterwards, or `{ error }` when the table cannot be read.
   * @param {string} datasetId
   * @param {any} sheet
   * @returns {{ text?: string, error?: string }}
   */
  function applyDatasetTable(datasetId, sheet) {
    const current = datasets.find((item) => item.id === datasetId);
    if (!current) return { error: t("The dataset is no longer in this file") };
    try {
      const base = datasetEditableText(current);
      const text = sheetToText(sheet, base);
      if (text === base) return { text };
      const { dataset } = datasetWithEditedText(current, text, tree);
      updateEditor((present) => ({
        ...present,
        datasets: present.datasets.map((item) => item.id === current.id ? dataset : item)
      }));
      return { text };
    } catch (error) {
      return { error: error.message };
    }
  }

  return {
    applyDatasetSheet, applyDatasetTable, closeDatasetSheet, newDatasetOpen, openNewDatasetSheet, setNewDatasetOpen,
    sheetDialog, sheetDialogStale: stale, sheetDraftDataset
  };
}
