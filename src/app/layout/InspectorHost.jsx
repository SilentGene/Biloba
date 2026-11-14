import { AppearancePanel } from "../../ui/inspector/AppearancePanel.jsx";
import { useAppContext } from "../AppContext.js";

// Connects the right-hand panel to the app's settings, datasets and legends.
export function InspectorHost() {
  const {
    addInferredLegend, addManualLegend, alignLegends, datasetElementModeById, datasets, deleteLegend,
    legends, nodeLabelRange, nodeLabelRanges, openDatasetEditor, panelScrollRequest, selected,
    selectedLegendId, setDatasetElementModeById, setSelectedDataset, setSelectedLegendId,
    setSettings, settings, treeStats, updateDatasetConfig, updateLegend
  } = useAppContext();
  return (
    <AppearancePanel
      settings={settings}
      setSettings={setSettings}
      tipCount={treeStats.leaves}
      nodeLabelRange={nodeLabelRange}
      nodeLabelRanges={nodeLabelRanges}
      dataset={selected}
      datasets={datasets}
      scrollRequest={panelScrollRequest}
      onDatasetConfigChange={updateDatasetConfig}
      datasetElementModeById={datasetElementModeById}
      onDatasetElementModeChange={(datasetId, mode) => setDatasetElementModeById((current) => ({ ...current, [datasetId]: mode }))}
      onSelectDataset={setSelectedDataset}
      onOpenManualDatasetEditor={openDatasetEditor}
      legends={legends}
      selectedLegendId={selectedLegendId}
      onSelectLegend={setSelectedLegendId}
      onAddManualLegend={addManualLegend}
      onAddInferredLegend={addInferredLegend}
      onUpdateLegend={updateLegend}
      onDeleteLegend={deleteLegend}
      onAlignLegends={alignLegends}
    />
  );
}
