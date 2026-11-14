import { useState } from "react";

// The dataset list: show/hide, reorder, delete, choose for editing.
export function useDatasetList({ datasets, setDatasets, setSelectedDataset, setStatus, updateEditor }) {
  const [panelScrollRequest, setPanelScrollRequest] = useState(null);

  const [draggedDatasetId, setDraggedDatasetId] = useState(null);

  const [datasetDropTarget, setDatasetDropTarget] = useState(null);

  function toggleDatasetVisibility(datasetId) {
    updateEditor((present) => ({
      ...present,
      datasets: present.datasets.map((item) => (item.id === datasetId ? { ...item, enabled: !item.enabled } : item))
    }));
    const dataset = datasets.find((item) => item.id === datasetId);
    if (dataset) setStatus(`${dataset.enabled ? "Hidden" : "Shown"} dataset ${dataset.name}`);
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
    setStatus(`Moved ${dataset.name} ${position} ${target.name}`);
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
        selectedDataset: present.selectedDataset === datasetId ? nextDatasets[0]?.id || null : present.selectedDataset,
        labelStyles: present.labelStyles.filter((style) => style.sourceDatasetId !== datasetId),
        nodeStyles: present.nodeStyles.filter((style) => style.sourceDatasetId !== datasetId),
        coloredRanges: present.coloredRanges.filter((range) => range.sourceDatasetId !== datasetId)
      };
    });
    const dataset = datasets.find((item) => item.id === datasetId);
    if (dataset) setStatus(`Deleted dataset ${dataset.name}`);
  }

  function selectDatasetForEditing(dataset) {
    setSelectedDataset(dataset.id);
    setPanelScrollRequest({ section: "datasets", id: crypto.randomUUID() });
  }

  return {
    datasetDropTarget, deleteDataset, draggedDatasetId, finishDatasetDrag, moveDataset,
    moveDatasetByOffset, panelScrollRequest, selectDatasetForEditing, setDatasetDropTarget,
    setDraggedDatasetId, toggleDatasetVisibility
  };
}
