import { InspectorHost } from "./layout/InspectorHost.jsx";
import { Toolbar } from "./layout/Toolbar.jsx";
import { Sidebar } from "./layout/Sidebar.jsx";
import { Workspace } from "./layout/Workspace.jsx";
import { StatusBar } from "./layout/StatusBar.jsx";
import { CloseConfirmDialog } from "./dialogs/CloseConfirmDialog.jsx";
import { UnmatchedRowsDialog } from "./dialogs/UnmatchedRowsDialog.jsx";
import { NodeStyleDialogHost } from "./dialogs/NodeStyleDialogHost.jsx";
import { DatasetSourceDialog } from "./dialogs/DatasetSourceDialog.jsx";
import { AboutDialog } from "./dialogs/AboutDialog.jsx";
import { DatasetGuideDialog } from "./dialogs/DatasetGuideDialog.jsx";
import { PruneDialog } from "./dialogs/PruneDialog.jsx";
import { TreeTaskDialog } from "./dialogs/TreeTaskDialog.jsx";
import { AppContext } from "./AppContext.js";
import { useEditorStore } from "./hooks/useEditorStore.js";
import { useAppUi } from "./hooks/useAppUi.js";
import { useCanvasAlerts } from "./hooks/useCanvasAlerts.js";
import { useActiveTree } from "./hooks/useActiveTree.js";
import { useTreeData } from "./hooks/useTreeData.js";
import { useAutoSettings } from "./hooks/useAutoSettings.js";
import { useTipSearch } from "./hooks/useTipSearch.js";
import { useLegendActions } from "./hooks/useLegendActions.js";
import { useRecentFiles } from "./hooks/useRecentFiles.js";
import { useReplaceLabels } from "./hooks/useReplaceLabels.js";
import { useTreeTabs } from "./hooks/useTreeTabs.jsx";
import { useDatasetMatching } from "./hooks/useDatasetMatching.js";
import { useNodeDatasets } from "./hooks/useNodeDatasets.js";
import { useDatasetList } from "./hooks/useDatasetList.js";
import { useDatasetConfig } from "./hooks/useDatasetConfig.jsx";
import { useDatasetSourceEditor } from "./hooks/useDatasetSourceEditor.js";
import { useImportFiles } from "./hooks/useImportFiles.js";
import { useOpenFiles } from "./hooks/useOpenFiles.js";
import { useSaveProject } from "./hooks/useSaveProject.js";
import { useSaveFile } from "./hooks/useSaveFile.js";
import { useExport } from "./hooks/useExport.js";
import { useCloseConfirmation } from "./hooks/useCloseConfirmation.js";
import { useTreeEditing } from "./hooks/useTreeEditing.js";
import { useStyleDialog } from "./hooks/useStyleDialog.js";
import { useStyleDrafts } from "./hooks/useStyleDrafts.js";
import { useNodeMenu } from "./hooks/useNodeMenu.js";
import { useShortcuts } from "./hooks/useShortcuts.js";
import { useFileSwitchCleanup } from "./hooks/useFileSwitchCleanup.js";
import { useStyleRules } from "./hooks/useStyleRules.js";
import { StyleRulesWindow } from "./layout/StyleRulesWindow.jsx";

export function App() {
  const {
    activeHistory, activeTreeId, branchStyles, collapsedNodeIds, coloredRanges, datasets,
    dispatchEditor, editorState, labelStyles, legends, nodeStyles, notes, redoEditor,
    replaceEditorState, replaceEditorUpdate, rotatedNodeIds, selectedDataset, setBranchStyles,
    setCollapsedNodeIds, setColoredRanges, setDatasets, setLabelStyles, setLegends, setNodeStyles,
    setNotes, setRotatedNodeIds, setSelectedDataset, setSettings, settings, t, treeTabs, undoEditor,
    updateEditor
  } = useEditorStore();
  const {
    aboutOpen, appVersion, canvasScaleStore, datasetGuideOpen, openMenu, setAboutOpen,
    setDatasetGuideOpen, setOpenMenu, setStatus, status, svgRef, toggleFullscreen, toolbarRef
  } = useAppUi();
  const {
    canvasAlert, clearCanvasAlertTimer, dismissCanvasAlert, scheduleCanvasAlertDismiss,
    setCanvasAlert, showCanvasError, showCanvasWarning, showDatasetSuccess
  } = useCanvasAlerts();
  const {
    activeFile, activeFileId, activeTree, cladeAnnotations, currentFileName, currentFileTrees,
    fileTabs, hasActiveTree, newick, selectedTreeByFileRef, setCladeAnnotations, treeSource
  } = useActiveTree({ activeTreeId, treeTabs, updateEditor });
  const {
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule, openStyleRules, removeStyleRule,
    styleRules, styleRulesDraft, styleRulesOpen, updateStyleRule
  } = useStyleRules({ activeFileId, datasets, setStatus, updateEditor });
  const {
    branchStats, displayTree, effectiveColoredRanges, effectiveLabelStyles,
    effectiveNodeStyles, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, selected, tree,
    treeError, treeStats, treeSummaryById, visualDatasets
  } = useTreeData({
    activeTree, collapsedNodeIds, coloredRanges, datasets, labelStyles, newick,
    nodeStyles, rotatedNodeIds, selectedDataset, settings, styleRulesDraft, treeTabs
  });
  useAutoSettings({ displayTree, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, setSettings, settings });
  const {
    chooseTipSearchResult, selectedTipSearch, selectedTipSearchId, setSelectedTipSearchId,
    tipSearchHighlightStore, tipSearchOptions, tipSearchStore
  } = useTipSearch({ displayTree, effectiveLabelStyles, setStatus });
  const {
    addInferredLegend, addManualLegend, alignLegends, deleteLegend, selectedLegendId,
    setSelectedLegendId, updateLegend
  } = useLegendActions({ datasets, legends, selectedDataset, setLegends, setStatus });
  const { recentMenuItems, rememberRecentFile, removeRecentFile } = useRecentFiles();
  const {
    closeReplacePopover, isReplacePopoverClosing, replaceAllTipLabels, replaceDraft,
    replaceNextTipLabel, replacePopoverVisible, setReplaceCursorId, setReplaceDraft,
    toggleReplacePopover
  } = useReplaceLabels({ openMenu, setOpenMenu, setStatus, settings, tipSearchOptions, tree, updateEditor });
  const { addTreeTabs, closeTreeTab, showTipLabelSamplingWarning } = useTreeTabs({ replaceEditorUpdate, selectedTreeByFileRef, t, treeTabs, updateEditor });
  const { applyLeafLabelDataset, resolveNodeDatasetTargets, summarizeDatasetMatches } = useDatasetMatching({ setLabelStyles, settings, tree });
  const { applyColoredRangeDataset, applyNodeDataset } = useNodeDatasets({ resolveNodeDatasetTargets, setColoredRanges, setNodeStyles, tree });
  const {
    datasetDropTarget, deleteDataset, draggedDatasetId, finishDatasetDrag, moveDataset,
    moveDatasetByOffset, panelScrollRequest, selectDatasetForEditing, setDatasetDropTarget,
    setDraggedDatasetId, toggleDatasetVisibility
  } = useDatasetList({ datasets, setDatasets, setSelectedDataset, setStatus, updateEditor });
  const { datasetElementModeById, setDatasetElementModeById, updateDatasetConfig } = useDatasetConfig({
    applyColoredRangeDataset, applyNodeDataset, coloredRanges, datasets, labelStyles, nodeStyles, setStatus, tree,
    updateEditor
  });
  const {
    applyDatasetEditor, datasetEditor, openDatasetEditor, setDatasetEditor, setUnmatchedRowsDialog,
    unmatchedRowsDialog
  } = useDatasetSourceEditor({
    applyColoredRangeDataset, applyLeafLabelDataset, applyNodeDataset, coloredRanges, datasets,
    labelStyles, nodeStyles, selected, setSelectedDataset, setStatus, tree, updateEditor
  });
  const { importPayloads } = useImportFiles({
    addTreeTabs, applyColoredRangeDataset, applyLeafLabelDataset, applyNodeDataset, datasets,
    rememberRecentFile, replaceEditorState, setDatasets, setSelectedDataset, setStatus,
    showDatasetSuccess, showTipLabelSamplingWarning, summarizeDatasetMatches, tree
  });
  const { onDragOver, onDrop, openDatasetFiles, openFiles, openFilesAs, openRecentFile, readDroppedFiles } = useOpenFiles({ importPayloads, setOpenMenu, setStatus, showCanvasError });
  const { saveNexusProject, saveProject, savingTreeIds, withTreeSaving } = useSaveProject({
    activeTree, currentFileTrees, dispatchEditor, editorState, rememberRecentFile, setStatus
  });
  const { saveAs, saveCurrentFile } = useSaveFile({
    activeTree, cladeAnnotations, currentFileTrees, dispatchEditor, editorState, labelStyles, newick,
    rememberRecentFile, rotatedNodeIds, saveNexusProject, saveProject, setOpenMenu, setStatus,
    showCanvasError, treeStats, withTreeSaving
  });
  const { exportAs } = useExport({ activeTree, setOpenMenu, setStatus, svgRef });
  const { closeRequest, confirmCloseWithoutSaving, requestCloseTreeTab, saveThenClose, setCloseRequest } = useCloseConfirmation({
    activeFileId, activeTree, closeTreeTab, fileTabs, saveCurrentFile, saveProject, treeTabs,
    updateEditor
  });
  const {
    cancelTreeTask, openPruneDialog, pruneActiveTree, pruneDialog, pruneDraft, rerootActiveTree,
    setPruneDialog, setPruneDraft, treeTask, updateActiveTreeNewick
  } = useTreeEditing({
    activeTree, branchStyles, collapsedNodeIds, coloredRanges, labelStyles, newick, nodeStyles,
    rotatedNodeIds, setOpenMenu, setStatus, showCanvasWarning, treeSource, treeStats, updateEditor
  });
  const {
    coloredStripDraftMemoryRef, liveColoredRanges, liveLabelStyles, liveVisualDatasets, setStyleDialog, styleDialog
  } = useStyleDialog({ datasets, effectiveColoredRanges, effectiveLabelStyles, settings, tree, visualDatasets });
  const {
    addNodeToColoredRange, applyBranchDraft, applyColoredStripDraft, applyLabelDraft, applyNodeDraft,
    applyRangeDraft
  } = useStyleDrafts({
    coloredRanges, coloredStripDraftMemoryRef, datasets, setBranchStyles, setColoredRanges,
    setDatasets, setNodeStyles, setSelectedDataset, setStatus, setStyleDialog,
    settings, styleDialog, tree, updateEditor
  });
  const { handleNodeMenuAction } = useNodeMenu({
    addNodeToColoredRange, cladeAnnotations, coloredStripDraftMemoryRef, effectiveLabelStyles, newick, setCollapsedNodeIds,
    setRotatedNodeIds, setStatus, setStyleDialog, settings, treeSource, updateActiveTreeNewick
  });
  useShortcuts({ activeTreeId, openFilesAs, requestCloseTreeTab, saveCurrentFile, saveProject, toggleFullscreen });
  useFileSwitchCleanup({
    activeFileId, setCanvasAlert, setDatasetDropTarget, setDatasetEditor, setDraggedDatasetId,
    setStyleDialog, setUnmatchedRowsDialog
  });

  // Everything the layout and dialog components read from the app.
  const appContext = {
    aboutOpen, activeFile, activeHistory, activeTree, activeTreeId, addInferredLegend,
    addManualLegend, alignLegends, appVersion, applyBranchDraft, applyColoredStripDraft,
    applyDatasetEditor, applyLabelDraft, applyNodeDraft, applyRangeDraft, branchStats, branchStyles,
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule,
    openStyleRules, removeStyleRule, styleRules, styleRulesOpen, tree, updateStyleRule,
    cancelTreeTask, canvasAlert, datasetGuideOpen, setDatasetGuideOpen, canvasScaleStore, chooseTipSearchResult, cladeAnnotations, clearCanvasAlertTimer,
    closeReplacePopover, closeRequest, confirmCloseWithoutSaving, currentFileName, currentFileTrees,
    datasetDropTarget, datasetEditor, datasetElementModeById, datasets, deleteDataset, deleteLegend,
    dismissCanvasAlert, displayTree, draggedDatasetId, effectiveLabelStyles, effectiveNodeStyles,
    exportAs, fileTabs, finishDatasetDrag, handleNodeMenuAction, hasActiveTree, importPayloads,
    isReplacePopoverClosing, legends, liveColoredRanges, liveLabelStyles, liveVisualDatasets, moveDataset,
    moveDatasetByOffset, nodeLabelRange, nodeLabelRanges, notes, openDatasetEditor, openDatasetFiles,
    openFiles, openFilesAs, openMenu, openPruneDialog, openRecentFile, panelScrollRequest,
    pruneActiveTree, pruneDialog, pruneDraft, readDroppedFiles, recentMenuItems, redoEditor,
    removeRecentFile, replaceAllTipLabels, replaceDraft, replaceNextTipLabel, replacePopoverVisible,
    requestCloseTreeTab, rerootActiveTree, saveAs, saveCurrentFile, saveThenClose, savingTreeIds,
    scheduleCanvasAlertDismiss, selectDatasetForEditing, selected, selectedDataset, selectedLegendId,
    selectedTipSearch, selectedTipSearchId, selectedTreeByFileRef, setAboutOpen,
    setCladeAnnotations, setCloseRequest, setDatasetDropTarget, setDatasetEditor,
    setDatasetElementModeById, setDraggedDatasetId, setNotes, setOpenMenu, setPruneDialog,
    setPruneDraft, setReplaceCursorId, setReplaceDraft, setSelectedDataset, setSelectedLegendId,
    setSelectedTipSearchId, setSettings, setStatus, setStyleDialog,
    setUnmatchedRowsDialog, settings, showCanvasError, status, styleDialog, svgRef, t,
    tipSearchHighlightStore, tipSearchOptions, tipSearchStore, toggleDatasetVisibility, toggleReplacePopover, toolbarRef, treeError,
    treeStats, treeSummaryById, treeTask, undoEditor, unmatchedRowsDialog,
    updateDatasetConfig, updateEditor, updateLegend
  };

  return (
    <AppContext.Provider value={appContext}>
      <main className="app" onDragOver={onDragOver} onDrop={onDrop}>
        <Toolbar />

        <StyleRulesWindow />

        <Sidebar />

        <Workspace />

        <InspectorHost />

        <StatusBar />
      </main>
      <CloseConfirmDialog />
      <UnmatchedRowsDialog />
      <NodeStyleDialogHost />
      <DatasetSourceDialog />
      <AboutDialog />
      <DatasetGuideDialog />
      <PruneDialog />
      <TreeTaskDialog />
    </AppContext.Provider>
  );
}
