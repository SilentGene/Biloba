import { useEffect, useMemo, useState } from "react";
import {
  createManualLegend,
  inferLegendFromDataset,
  legendDimensions,
  nextLegendPosition,
  normalizeLegend,
  supportLegendSource
} from "../../model/legends.js";
import { arrayMax, arrayMin } from "../../utils/numbers.js";
import { t } from "../../i18nCore.js";

// Adding, inferring, editing, deleting and aligning legends.
export function useLegendActions({ datasets, legends, nodeLabelRanges, selectedDataset, setLegends, setStatus, settings }) {
  const [selectedLegendId, setSelectedLegendId] = useState(null);
  // The legend whose settings dialog (LegendSettingsDialog) is open, or null.
  const [settingsLegendId, setSettingsLegendId] = useState(null);

  useEffect(() => {
    if (selectedLegendId && !legends.some((legend) => legend.id === selectedLegendId)) setSelectedLegendId(legends[0]?.id || null);
  }, [legends, selectedLegendId]);

  // The support values shown as branch label symbols, offered beside the datasets; null when none are.
  const supportLegend = useMemo(() => supportLegendSource(settings, nodeLabelRanges), [nodeLabelRanges, settings]);

  // A click on a legend in the sidebar or on the canvas: choose it and open its settings.
  function selectLegendForEditing(legendId) {
    setSelectedLegendId(legendId);
    setSettingsLegendId(legendId);
  }

  function addManualLegend() {
    const legend = createManualLegend(legends.length, nextLegendPosition(legends));
    setLegends((items) => [...items, legend]);
    selectLegendForEditing(legend.id);
    setStatus(t("Added a manual legend group"));
  }

  function addInferredLegend(datasetId = selectedDataset) {
    const sourceDataset = datasets.find((dataset) => dataset.id === datasetId) || null;
    const legend = inferLegendFromDataset(sourceDataset, legends.length, nextLegendPosition(legends));
    if (!legend) {
      setStatus(t("Select a dataset before inferring a legend"));
      return;
    }
    setLegends((items) => [...items, legend]);
    selectLegendForEditing(legend.id);
    setStatus(t("Added a legend inferred from {name}", { name: sourceDataset.name }));
  }

  function addSupportLegend() {
    if (!supportLegend) return;
    const name = t(supportLegend.name);
    const legend = normalizeLegend({ title: name, entries: supportLegend.entries, ...nextLegendPosition(legends) }, legends.length);
    setLegends((items) => [...items, legend]);
    selectLegendForEditing(legend.id);
    setStatus(t("Added a legend inferred from {name}", { name }));
  }

  function updateLegend(legendId, patch) {
    setLegends((items) => items.map((legend) => legend.id === legendId ? normalizeLegend({ ...legend, ...patch }) : legend));
  }

  // The eye button in the sidebar's legend list: draw the legend or not.
  function toggleLegendVisibility(legendId) {
    const legend = legends.find((item) => item.id === legendId);
    if (!legend) return;
    updateLegend(legendId, { enabled: legend.enabled === false });
    setStatus(legend.enabled === false ? t("Shown legend {name}", { name: legend.title }) : t("Hidden legend {name}", { name: legend.title }));
  }

  function deleteLegend(legendId) {
    setLegends((items) => items.filter((legend) => legend.id !== legendId));
    setStatus(t("Removed legend group"));
  }

  function alignLegends(mode) {
    if (legends.length < 2) {
      setStatus(t("Add at least two legend groups to align them"));
      return;
    }
    const measured = legends.map((legend) => ({ legend, ...legendDimensions(legend) }));
    const left = arrayMin(measured.map((item) => item.legend.x));
    const right = arrayMax(measured.map((item) => item.legend.x + item.width));
    const top = arrayMin(measured.map((item) => item.legend.y));
    const bottom = arrayMax(measured.map((item) => item.legend.y + item.height));
    const nextPosition = new Map();
    if (mode === "distribute-x") {
      const sorted = [...measured].sort((a, b) => a.legend.x - b.legend.x);
      const totalWidth = sorted.reduce((sum, item) => sum + item.width, 0);
      const gap = sorted.length > 1 ? Math.max(0, (right - left - totalWidth) / (sorted.length - 1)) : 0;
      let x = left;
      sorted.forEach((item) => { nextPosition.set(item.legend.id, { x }); x += item.width + gap; });
    } else if (mode === "distribute-y") {
      const sorted = [...measured].sort((a, b) => a.legend.y - b.legend.y);
      const totalHeight = sorted.reduce((sum, item) => sum + item.height, 0);
      const gap = sorted.length > 1 ? Math.max(0, (bottom - top - totalHeight) / (sorted.length - 1)) : 0;
      let y = top;
      sorted.forEach((item) => { nextPosition.set(item.legend.id, { y }); y += item.height + gap; });
    } else {
      measured.forEach((item) => {
        if (mode === "left") nextPosition.set(item.legend.id, { x: left });
        if (mode === "center-x") nextPosition.set(item.legend.id, { x: (left + right - item.width) / 2 });
        if (mode === "right") nextPosition.set(item.legend.id, { x: right - item.width });
        if (mode === "top") nextPosition.set(item.legend.id, { y: top });
        if (mode === "center-y") nextPosition.set(item.legend.id, { y: (top + bottom - item.height) / 2 });
        if (mode === "bottom") nextPosition.set(item.legend.id, { y: bottom - item.height });
      });
    }
    setLegends((items) => items.map((legend) => ({ ...legend, ...(nextPosition.get(legend.id) || {}) })));
    setStatus(t("Aligned {count} legend groups", { count: legends.length }));
  }

  return {
    addInferredLegend, addManualLegend, addSupportLegend, alignLegends, deleteLegend, selectedLegendId,
    selectLegendForEditing, setSelectedLegendId, setSettingsLegendId, settingsLegendId, supportLegend, toggleLegendVisibility, updateLegend
  };
}
