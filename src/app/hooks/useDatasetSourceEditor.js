import { Modal } from "antd";
import { useState } from "react";
import { datasetEditableText, datasetWithEditedText } from "../../datasets/editing.js";
import { t } from "../../i18nCore.js";

/**
 * The status line, and a warning when rows did not match the tree, after a dataset was edited.
 * @param {any} dataset
 * @param {{ matched: number, unmatchedRows?: any[] } | null} match null for a type that does not style the tree
 * @param {(text: string) => void} setStatus
 * @param {string} [addedMessage] status for a new dataset that does not style the tree
 */
export function announceAppliedDataset(dataset, match, setStatus, addedMessage) {
  if (match) {
    setStatus(t("Applied dataset changes to {name}: {matched}/{total} rules matched", { name: dataset.name, matched: match.matched, total: dataset.items }));
  } else {
    setStatus(addedMessage ? t(addedMessage, { name: dataset.name }) : t("Applied dataset changes to {name}", { name: dataset.name }));
  }
  if (match?.unmatchedRows?.length) {
    Modal.warning({
      title: t("Dataset applied with unmatched IDs"),
      content: match.unmatchedRows.length === 1
        ? t("1 row could not be matched to the current tree.")
        : t("{count} rows could not be matched to the current tree.", { count: match.unmatchedRows.length }),
      okText: t("OK")
    });
  }
}

// Editing a dataset's TOML by hand, and the unmatched-rows report.
export function useDatasetSourceEditor({
  datasets, selected, setSelectedDataset, setStatus, tree, updateEditor
}) {
  const [unmatchedRowsDialog, setUnmatchedRowsDialog] = useState(null);

  const [datasetEditor, setDatasetEditor] = useState(null);

  function openDatasetEditor(dataset = selected) {
    if (!dataset) return;
    setSelectedDataset(dataset.id);
    setDatasetEditor({
      id: dataset.id,
      name: dataset.name,
      type: dataset.type,
      text: datasetEditableText(dataset),
      error: ""
    });
  }

  function applyDatasetEditor() {
    if (!datasetEditor) return;
    const current = datasets.find((dataset) => dataset.id === datasetEditor.id);
    if (!current) {
      setDatasetEditor(null);
      return;
    }
    try {
      const { dataset: nextDataset, match: result } = datasetWithEditedText(current, datasetEditor.text, tree);
      updateEditor((present) => ({
        ...present,
        datasets: present.datasets.map((dataset) => dataset.id === current.id ? nextDataset : dataset)
      }));
      announceAppliedDataset(nextDataset, result, setStatus);
      setDatasetEditor(null);
    } catch (error) {
      setDatasetEditor((value) => value ? { ...value, error: error.message } : value);
    }
  }

  return {
    applyDatasetEditor, datasetEditor, openDatasetEditor, setDatasetEditor, setUnmatchedRowsDialog,
    unmatchedRowsDialog
  };
}
