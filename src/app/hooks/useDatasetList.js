import { useState } from "react";
import { t } from "../../i18nCore.js";

// The dataset list: show/hide, reorder, delete, choose for editing (in the dataset settings dialog).
export function useDatasetList({ datasets, setDatasets, setSelectedDataset, setStatus, updateEditor }) {
  const [draggedDatasetId, setDraggedDatasetId] = useState(null);

  const [datasetDropTarget, setDatasetDropTarget] = useState(null);

  // The dataset whose settings dialog (DatasetSettingsDialog) is open, or null.
  const [settingsDatasetId, setSettingsDatasetId] = useState(null);

  function toggleDatasetVisibility(datasetId) {
    updateEditor((present) => ({
      ...present,
      datasets: present.datasets.map((item) => (item.id === datasetId ? { ...item, enabled: !item.enabled } : item))
    }));
    const dataset = datasets.find((item) => item.id === datasetId);
    if (dataset) setStatus(dataset.enabled ? t("Hidden dataset {name}", { name: dataset.name }) : t("Shown dataset {name}", { name: dataset.name }));
  }

  function moveDataset(datasetId, targetId, position = "before") {
    if (!datasetId || !targetId || datasetId === targetId) return;
    const dataset = datasets.find((item) => item.id === datasetId);
    const target = datasets.find((item) => item.id === targetId);
    if (!dataset || !target) return;
    setDatasets((items) => {
      const movingItem = items.find((item) => item.id === datasetId);
      if (!movingItem) return items;
      const remaining = items.filter((item) => item.id !== datasetId);
      const targetIndex = remaining.findIndex((item) => item.id === targetId);
      if (targetIndex < 0) return items;
      const insertAt = targetIndex + (position === "after" ? 1 : 0);
      const next = [...remaining];
      next.splice(insertAt, 0, movingItem);
      return next;
    });
    setStatus(position === "after"
      ? t("Moved {name} after {target}", { name: dataset.name, target: target.name })
      : t("Moved {name} before {target}", { name: dataset.name, target: target.name }));
  }

  function moveDatasetByOffset(datasetId, offset) {
    const currentIndex = datasets.findIndex((item) => item.id === datasetId);
    const nextIndex = currentIndex + offset;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= datasets.length) return;
    moveDataset(datasetId, datasets[nextIndex].id, offset < 0 ? "before" : "after");
  }

  function finishDatasetDrag() {
    setDraggedDatasetId(null);
    setDatasetDropTarget(null);
  }

  function deleteDataset(datasetId) {
    updateEditor((present) => {
      const nextDatasets = present.datasets.filter((item) => item.id !== datasetId);
      return {
        ...present,
        datasets: nextDatasets,
        selectedDataset: present.selectedDataset === datasetId ? nextDatasets[0]?.id || null : present.selectedDataset
      };
    });
    const dataset = datasets.find((item) => item.id === datasetId);
    if (dataset) setStatus(t("Deleted dataset {name}", { name: dataset.name }));
  }

  function selectDatasetForEditing(dataset) {
    setSelectedDataset(dataset.id);
    setSettingsDatasetId(dataset.id);
  }

  return {
    datasetDropTarget, deleteDataset, draggedDatasetId, finishDatasetDrag, moveDataset,
    moveDatasetByOffset, selectDatasetForEditing, setDatasetDropTarget,
    setDraggedDatasetId, setSettingsDatasetId, settingsDatasetId, toggleDatasetVisibility
  };
}
