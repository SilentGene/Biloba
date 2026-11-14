import { Modal } from "antd";
import { parse as parseToml } from "smol-toml";
import { useState } from "react";
import { contentWithoutByteOrderMark } from "../../datasets/table.js";
import { datasetEditableText } from "../../datasets/editing.js";
import { describeDataset, isBilobaDataset } from "../../datasets/parse.js";
import { normalizeColoredRanges } from "../../model/styles.js";
import { upsertScopedStyle } from "../../model/labelReplace.js";
import { isStyleRulesDataset } from "../../datasets/labelRules.js";

// Editing a dataset's TOML by hand, and the unmatched-rows report.
export function useDatasetSourceEditor({
  applyColoredRangeDataset, applyLeafLabelDataset, applyNodeDataset, coloredRanges, datasets,
  labelStyles, nodeStyles, selected, setSelectedDataset, setStatus, tree, updateEditor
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
      text: datasetEditableText(dataset, { labelStyles, nodeStyles, coloredRanges }),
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
      parseToml(datasetEditor.text);
      if (!isBilobaDataset(datasetEditor.text)) throw new Error("The text does not contain a supported Biloba Dataset TOML section");
      const info = describeDataset(datasetEditor.text);
      if (info.type !== current.type) throw new Error(`Dataset type cannot be changed from ${current.type} to ${info.type}`);
      if (["LEAF_LABEL", "NODE", "COLORED_RANGE"].includes(info.type) && !tree) {
        throw new Error(`Open a tree before applying a ${info.type} dataset`);
      }
      const result = info.type === "LEAF_LABEL"
        ? applyLeafLabelDataset(info.rows || [], current.id, false)
        : info.type === "NODE"
          ? applyNodeDataset(info.rows || [], current.id, false, info.config)
          : info.type === "COLORED_RANGE"
            ? applyColoredRangeDataset(info.rows || [], current.id, false, info.config)
            : null;
      const nextDataset = {
        ...current,
        ...info,
        id: current.id,
        name: info.name || current.name,
        enabled: current.enabled,
        sourceContent: contentWithoutByteOrderMark(datasetEditor.text),
        matched: result?.matched ?? info.items,
        skipped: result?.skipped ?? 0
      };
      if (info.type !== "COLORED_RANGE") delete nextDataset.manualColoredRanges;
      if (info.type !== "COLORED_STRIP") delete nextDataset.manualColoredStrips;
      updateEditor((present) => {
        let nextLabelStyles = present.labelStyles.filter((style) => style.sourceDatasetId !== current.id);
        let nextNodeStyles = present.nodeStyles.filter((style) => style.sourceDatasetId !== current.id);
        let nextColoredRanges = present.coloredRanges.filter((range) => range.sourceDatasetId !== current.id);
        // The style rules datasets are matched live, so their styles are not stored.
        const storeStyles = !isStyleRulesDataset(nextDataset);
        if (result?.styles && info.type === "LEAF_LABEL" && storeStyles) {
          nextLabelStyles = result.styles.reduce((items, style) => upsertScopedStyle(items, style), nextLabelStyles);
        }
        if (result?.styles && info.type === "NODE" && storeStyles) {
          nextNodeStyles = result.styles.reduce((items, style) => upsertScopedStyle(items, style), nextNodeStyles);
        }
        if (result?.ranges) nextColoredRanges = [...nextColoredRanges, ...normalizeColoredRanges(result.ranges)];
        return {
          ...present,
          datasets: present.datasets.map((dataset) => dataset.id === current.id ? nextDataset : dataset),
          labelStyles: nextLabelStyles,
          nodeStyles: nextNodeStyles,
          coloredRanges: nextColoredRanges
        };
      });
      setStatus(`Applied dataset changes to ${nextDataset.name}${result ? `: ${result.matched}/${info.items} rules matched` : ""}`);
      setDatasetEditor(null);
      if (result?.skippedRows?.length) {
        Modal.warning({
          title: "Dataset applied with unmatched IDs",
          content: `${result.skippedRows.length} row${result.skippedRows.length === 1 ? "" : "s"} could not be matched to the current tree.`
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
