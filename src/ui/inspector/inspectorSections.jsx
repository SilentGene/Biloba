import { Database } from "lucide-react";
import {
  BranchControls,
  LayoutControls,
  NodeLabelControls,
  NodeSymbolControls,
  TipLabelControls
} from "./appearanceSections.jsx";
import { DatasetEditorListPanel } from "./DatasetEditorPanel.jsx";
import { LegendIcon } from "./LegendIcon.jsx";
import { LegendPanel } from "./LegendPanel.jsx";

// The panel's sections in order: their titles, icons, toggles, reset actions and content.
export function buildInspectorSections({
  dataset, datasetElementModeById, datasets, legends, nodeLabelRange, nodeLabelRanges,
  onAddInferredLegend, onAddManualLegend, onAlignLegends, onDatasetConfigChange,
  onDatasetElementModeChange, onDeleteLegend, onOpenManualDatasetEditor, onSelectDataset,
  onSelectLegend, onUpdateLegend, resetBranchLabels, resetBranches, resetLayout, resetNodeSymbols,
  resetTipLabels, selectedLegendId, settings, tipCount, update, updateColor
}) {
  const sectionIcons = {
    layout: "/tool-icons/icon-layout.svg",
    tips: "/tool-icons/icon-title-leaf_text.svg",
    branch: "/tool-icons/icon-title-branch.svg",
    "node-labels": "/tool-icons/icon-title-branch_label.svg",
    "node-symbol": "/tool-icons/icon-title-node_symbol.svg"
  };

  const sections = [
    { key: "layout", label: "Layout", iconSrc: sectionIcons.layout, onReset: resetLayout, content: <LayoutControls settings={settings} update={update} /> },
    {
      key: "tips",
      label: "Leaf Text",
      iconSrc: sectionIcons.tips,
      onReset: resetTipLabels,
      checked: settings.showLabels,
      onToggle: (showLabels) => update({ showLabels }),
      content: <TipLabelControls settings={settings} tipCount={tipCount} update={update} updateColor={updateColor} />
    },
    { key: "branch", label: "Branch", iconSrc: sectionIcons.branch, onReset: resetBranches, content: <BranchControls settings={settings} update={update} updateColor={updateColor} /> },
    {
      key: "node-labels",
      label: "Branch Label",
      iconSrc: sectionIcons["node-labels"],
      onReset: resetBranchLabels,
      checked: settings.showBootstrap,
      onToggle: (showBootstrap) => update({ showBootstrap }),
      content: <NodeLabelControls settings={settings} update={update} updateColor={updateColor} nodeLabelRange={nodeLabelRange} nodeLabelRanges={nodeLabelRanges} />
    },
    {
      key: "node-symbol",
      label: "Node Symbol",
      iconSrc: sectionIcons["node-symbol"],
      onReset: resetNodeSymbols,
      content: <NodeSymbolControls settings={settings} update={update} />
    },
    {
      key: "datasets",
      label: "Datasets",
      Icon: Database,
      content: (
        <DatasetEditorListPanel
          datasets={datasets}
          selectedDatasetId={dataset?.id || null}
          onSelectDataset={onSelectDataset}
          onConfigChange={onDatasetConfigChange}
          datasetElementModeById={datasetElementModeById}
          onDatasetElementModeChange={onDatasetElementModeChange}
          onOpenManualEditor={onOpenManualDatasetEditor}
        />
      )
    },
    {
      key: "legend",
      label: "Legend",
      Icon: LegendIcon,
      content: (
        <LegendPanel
          dataset={dataset}
          datasets={datasets}
          legends={legends}
          selectedLegendId={selectedLegendId}
          onSelectLegend={onSelectLegend}
          onAddManualLegend={onAddManualLegend}
          onAddInferredLegend={onAddInferredLegend}
          onUpdateLegend={onUpdateLegend}
          onDeleteLegend={onDeleteLegend}
          onAlignLegends={onAlignLegends}
        />
      )
    }
  ];

  return { sections };
}
