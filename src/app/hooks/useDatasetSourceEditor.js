import { Modal } from "antd";
import { useState } from "react";
import { datasetEditableText, datasetWithEditedText } from "../../datasets/editing.js";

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
      setStatus(`Applied dataset changes to ${nextDataset.name}${result ? `: ${result.matched}/${nextDataset.items} rules matched` : ""}`);
      setDatasetEditor(null);
      if (result?.unmatchedRows?.length) {
        Modal.warning({
          title: "Dataset applied with unmatched IDs",
          content: `${result.unmatchedRows.length} row${result.unmatchedRows.length === 1 ? "" : "s"} could not be matched to the current tree.`
        });
      }
    } catch (error) {
      setDatasetEditor((value) => value ? { ...value, error: error.message } : value);
    }
  }

  return {
    applyDatasetEditor, datasetEditor, openDatasetEditor, setDatasetEditor, setUnmatchedRowsDialog,
    unmatchedRowsDialog
  };
}
