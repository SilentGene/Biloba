import { useSyncExternalStore } from "react";
import { TreeCanvas } from "../../ui/canvas/TreeCanvas.jsx";
import { useAppContext } from "../AppContext.js";

// Connects the tree canvas to the app's state and actions.
export function TreeCanvasHost() {
  const {
    activeTree,
    branchStyles,
    cladeAnnotations,
    deleteLegend,
    displayTree,
    effectiveLabelStyles,
    effectiveNodeStyles,
    handleNodeMenuAction,
    importPayloads,
    legends,
    liveColoredRanges,
    liveVisualDatasets,
    notes,
    datasets,
    readDroppedFiles,
    selectDatasetForEditing,
    selectLegendForEditing,
    selectedTipSearchId,
    tipSearchHighlightStore,
    canvasScaleStore,
    canvasViewportStore,
    setSelectedLegendId,
    setSettings,
    setStatus,
    settings,
    showCanvasError,
    svgRef,
    timeTree,
    updateLegend
  } = useAppContext();
  // Leaves matching the leaf search; a change re-renders only the canvas (see useTipSearch).
  const tipSearchLeafIds = useSyncExternalStore(tipSearchHighlightStore.subscribe, tipSearchHighlightStore.get);
  return (
    <TreeCanvas
      refEl={svgRef}
      tree={displayTree}
      datasets={liveVisualDatasets}
      settings={settings}
      coloredRanges={liveColoredRanges}
      branchStyles={branchStyles}
      labelStyles={effectiveLabelStyles}
      nodeStyles={effectiveNodeStyles}
      cladeAnnotations={cladeAnnotations}
      legends={legends}
      notes={settings.showNotes ? notes : ""}
      selectedTipId={selectedTipSearchId}
      searchLeafIds={tipSearchLeafIds}
      showAllTipLabels={settings.sampleTipLabels === false}
      zoom={1}
      isRooted={activeTree.rooted === true}
      timeTree={timeTree}
      viewKey={activeTree.id}
      onViewportChange={canvasScaleStore.set}
      onViewportMove={canvasViewportStore.set}
      onDatasetDrop={async (files) => {
        const payloads = await readDroppedFiles(files);
        await importPayloads(payloads);
      }}
      onNodeMenuAction={handleNodeMenuAction}
      onStatus={setStatus}
      onError={showCanvasError}
      onScaleBarValueChange={(scaleBarValue) => setSettings((value) => ({ ...value, scaleBarValue }))}
      onLegendChange={updateLegend}
      onLegendSelect={setSelectedLegendId}
      onLegendOpen={selectLegendForEditing}
      onLegendDelete={deleteLegend}
      onDatasetSelect={(datasetId) => {
        // Drafts drawn while a dialog is open are not in the list.
        const dataset = datasets.find((item) => item.id === datasetId);
        if (dataset) selectDatasetForEditing(dataset);
      }}
    />
  );
}
