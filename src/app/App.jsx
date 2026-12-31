import { InspectorHost } from "./layout/InspectorHost.jsx";
import { Toolbar } from "./layout/Toolbar.jsx";
import { Sidebar } from "./layout/Sidebar.jsx";
import { Workspace } from "./layout/Workspace.jsx";
import { StatusBar } from "./layout/StatusBar.jsx";
import { CloseConfirmDialog } from "./dialogs/CloseConfirmDialog.jsx";
import { LossySaveDialog } from "./dialogs/LossySaveDialog.jsx";
import { UnmatchedRowsDialog } from "./dialogs/UnmatchedRowsDialog.jsx";
import { NodeStyleDialogHost } from "./dialogs/NodeStyleDialogHost.jsx";
import { DatasetSourceDialog } from "./dialogs/DatasetSourceDialog.jsx";
import { DatasetSettingsDialog } from "./dialogs/DatasetSettingsDialog.jsx";
import { DatasetSheetDialog } from "./dialogs/DatasetSheetDialog.jsx";
import { NewDatasetDialog } from "./dialogs/NewDatasetDialog.jsx";
import { LegendSettingsDialog } from "./dialogs/LegendSettingsDialog.jsx";
import { AboutDialog } from "./dialogs/AboutDialog.jsx";
import { DatasetGuideDialog } from "./dialogs/DatasetGuideDialog.jsx";
import { PruneDialog } from "./dialogs/PruneDialog.jsx";
import { AutoCollapseDialog } from "./dialogs/AutoCollapseDialog.jsx";
import { TreeTaskDialog } from "./dialogs/TreeTaskDialog.jsx";
import { GitHubDialog } from "./dialogs/GitHubDialog.jsx";
import { McpDialog } from "./dialogs/McpDialog.jsx";
import { UpdateDialog } from "./dialogs/UpdateDialog.jsx";
import { LibraryDialog } from "./dialogs/LibraryDialog.jsx";
import { AppContext } from "./AppContext.js";
import { useEditorStore } from "./hooks/useEditorStore.js";
import { useAppUi } from "./hooks/useAppUi.js";
import { useCanvasAlerts } from "./hooks/useCanvasAlerts.js";
import { useActiveTree } from "./hooks/useActiveTree.js";
import { useTreeData } from "./hooks/useTreeData.js";
import { useAutoSettings } from "./hooks/useAutoSettings.js";
import { useTipSearch } from "./hooks/useTipSearch.js";
import { useLegendActions } from "./hooks/useLegendActions.js";
import { useLibrary } from "./hooks/useLibrary.js";
import { useReplaceLabels } from "./hooks/useReplaceLabels.js";
import { useTreeTabs } from "./hooks/useTreeTabs.jsx";
import { useDatasetMatching } from "./hooks/useDatasetMatching.js";
import { useDatasetList } from "./hooks/useDatasetList.js";
import { useDatasetConfig } from "./hooks/useDatasetConfig.jsx";
import { useDatasetSourceEditor } from "./hooks/useDatasetSourceEditor.js";
import { useDatasetPreview, useDatasetSheet } from "./hooks/useDatasetSheet.js";
import { useImportFiles } from "./hooks/useImportFiles.js";
import { useOpenFiles } from "./hooks/useOpenFiles.js";
import { useSaveProject } from "./hooks/useSaveProject.js";
import { useSaveFile } from "./hooks/useSaveFile.js";
import { useGitHubStorage } from "./hooks/useGitHubStorage.js";
import { useExport } from "./hooks/useExport.js";
import { useCloseConfirmation } from "./hooks/useCloseConfirmation.js";
import { useTreeEditing } from "./hooks/useTreeEditing.jsx";
import { useAutoCollapse } from "./hooks/useAutoCollapse.js";
import { useStyleDialog, useStyleDialogLiveItems } from "./hooks/useStyleDialog.js";
import { useStyleDrafts } from "./hooks/useStyleDrafts.js";
import { useNodeMenu } from "./hooks/useNodeMenu.js";
import { useShortcuts } from "./hooks/useShortcuts.js";
import { useFileSwitchCleanup } from "./hooks/useFileSwitchCleanup.js";
import { useStyleRules } from "./hooks/useStyleRules.js";
import { useSystemOpenFiles } from "./hooks/useSystemOpenFiles.js";
import { useAutomationBridge } from "./hooks/useAutomationBridge.js";
import { useAppUpdates } from "./hooks/useAppUpdates.js";
import { useShowWindow } from "./hooks/useShowWindow.js";
import { StyleRulesWindow } from "./layout/StyleRulesWindow.jsx";

export function App() {
  const {
    activeHistory, activeTreeId, collapsedNodes, datasets, dispatchEditor, editorState, legends,
    notes, redoEditor, replaceEditorUpdate, rotatedNodes, selectedDataset,
    setDatasets, setLegends, setNotes, setSelectedDataset, setSettings, settings, t, treeTabs,
    undoEditor, updateEditor
  } = useEditorStore();
  const {
    aboutOpen, appVersion, canvasScaleStore, canvasViewportStore, datasetGuideOpen, openMenu, setAboutOpen,
    setDatasetGuideOpen, setOpenMenu, setStatus, status, svgRef, toggleFullscreen, toolbarRef
  } = useAppUi();
  const {
    canvasAlert, clearCanvasAlertTimer, dismissCanvasAlert, scheduleCanvasAlertDismiss,
    setCanvasAlert, showCanvasError, showCanvasWarning, showDatasetSuccess
  } = useCanvasAlerts();
  const {
    activeFile, activeFileId, activeTree, cladeAnnotations, collapsedNodeIds, currentFileName, currentFileTrees,
    fileTabs, hasActiveTree, newick, rotatedNodeIds, selectedTreeByFileRef, setCollapsedNodeIds,
    setRotatedNodeIds, treeSource
  } = useActiveTree({ activeTreeId, collapsedNodes, rotatedNodes, treeTabs, updateEditor });
  const {
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule, openStyleRules, removeStyleRule,
    styleRules, styleRulesDraft, styleRulesOpen, updateStyleRule
  } = useStyleRules({ activeFileId, datasets, setStatus, updateEditor });
  const {
    coloredStripDraftMemoryRef, previewCladeAnnotations, previewDatasets, setStyleDialog, styleDialog
  } = useStyleDialog({ cladeAnnotations, datasets, newick, settings });
  const { datasetPreview, setDatasetPreview, shownDatasets } = useDatasetPreview(datasets);
  const {
    branchStats, displayTree, effectiveBranchStyles, effectiveCladeAnnotations, effectiveColoredRanges,
    effectiveLabelStyles, effectiveNodeStyles, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges,
    selected, timeTree, tree, treeError, treeStats, treeSummaryById, visualDatasets
  } = useTreeData({
    activeTree, cladeAnnotations: previewCladeAnnotations || cladeAnnotations, collapsedNodeIds, datasets: shownDatasets, newick,
    rotatedNodeIds, selectedDataset, settings, styleDatasets: previewDatasets, styleRulesDraft, treeTabs
  });
  useAutoSettings({ displayTree, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, setSettings, settings });
  const {
    chooseTipSearchResult, selectedTipSearch, selectedTipSearchId, setSelectedTipSearchId,
    tipSearchHighlightStore, tipSearchOptions, tipSearchStore
  } = useTipSearch({ displayTree, effectiveLabelStyles, setStatus });
  const {
    addInferredLegend, addManualLegend, addSupportLegend, alignLegends, deleteLegend, selectedLegendId,
    selectLegendForEditing, setSelectedLegendId, setSettingsLegendId, settingsLegendId, supportLegend, toggleLegendVisibility, updateLegend
  } = useLegendActions({ datasets, legends, nodeLabelRanges, selectedDataset, setLegends, setStatus, settings });
  const {
    addPickedFilesToCollection, addToCollection, canRevealFile, createCollection, datasetTypes, deleteLibraryCollection, exportLibraryArchive,
    importLibraryArchive, library, libraryAvailable, readLibraryArchiveFile,
    autoBackupAvailable, backupSettings, changeBackupSettings, chooseBackupFolder, setAutoBackup,
    libraryOpen, libraryPath, libraryStatus, locateFile, missingPaths, moveLibraryCollection, readLibraryNotes, recentFiles, refreshDatasetTypes,
    refreshMissingPaths, rememberRecentFile, removeFromCollection, removeRecentFile, renameLibraryCollection,
    revealFile, revealLibrary, setLibraryOpen
  } = useLibrary({ setStatus, showCanvasError, showCanvasWarning });
  const {
    closeReplacePopover, isReplacePopoverClosing, replaceAllTipLabels, replaceDraft,
    replaceNextTipLabel, replacePopoverVisible, setReplaceCursorId, setReplaceDraft,
    toggleReplacePopover
  } = useReplaceLabels({ openMenu, setOpenMenu, setStatus, tipSearchOptions, tree, updateEditor });
  const { closeTreeTab, modalHolder, showDuplicateTipWarning, showTipLabelSamplingWarning } = useTreeTabs({ selectedTreeByFileRef, t, treeTabs, updateEditor });
  const { summarizeDatasetMatches } = useDatasetMatching({ tree });
  const {
    datasetDropTarget, deleteDataset, draggedDatasetId, finishDatasetDrag, moveDataset,
    moveDatasetByOffset, selectDatasetForEditing, setDatasetDropTarget,
    setDraggedDatasetId, setSettingsDatasetId, settingsDatasetId, toggleDatasetVisibility
  } = useDatasetList({ datasets, setDatasets, setSelectedDataset, setStatus, updateEditor });
  const { datasetElementModeById, setDatasetElementModeById, updateDatasetConfig } = useDatasetConfig({
    datasets, setStatus, updateEditor
  });
  const {
    applyDatasetEditor, datasetEditor, openDatasetEditor, setDatasetEditor, setUnmatchedRowsDialog,
    unmatchedRowsDialog
  } = useDatasetSourceEditor({
    datasets, selected, setSelectedDataset, setStatus, tree, updateEditor
  });
  const {
    applyDatasetSheet, applyDatasetTable, closeDatasetSheet, newDatasetOpen, openNewDatasetSheet, setNewDatasetOpen,
    sheetDialog, sheetDialogStale, sheetDraftDataset
  } = useDatasetSheet({
    activeFileId, datasets, setDatasetPreview, setDatasets, setSelectedDataset, setStatus, summarizeDatasetMatches,
    tree, updateEditor
  });
  const { importPayloads } = useImportFiles({
    datasets, rememberRecentFile, replaceEditorUpdate, setDatasets, setSelectedDataset, setStatus,
    showDatasetSuccess, showDuplicateTipWarning, showTipLabelSamplingWarning, tree
  });
  const { markFileSaved, saveNexusProject, saveProject, saveProjectToGitHub, savingTreeIds, withTreeSaving } = useSaveProject({
    activeTree, canvasViewportStore, currentFileTrees, dispatchEditor, editorState, rememberRecentFile, setStatus, showCanvasError
  });
  const {
    gitHubAvailable, gitHubDialog, openFromGitHub, openGitHubDialog, saveToGitHub, setGitHubDialog
  } = useGitHubStorage({ importPayloads, saveProjectToGitHub, setOpenMenu, setStatus });
  const {
    onDragOver, onDrop, openDatasetFiles, openFiles, openFilesAs, openFilePath, openLibraryFile, readDroppedFiles, showOpenFile
  } = useOpenFiles({
    activeTreeId, fileTabs, importPayloads, openGitHubDialog, selectedTreeByFileRef, setLibraryOpen, setOpenMenu,
    setStatus, showCanvasError, updateEditor
  });
  const { answerLossySave, lossySave, saveAs, saveCurrentFile } = useSaveFile({
    activeTree, canvasViewportStore, currentFileTrees, dispatchEditor, editorState, markFileSaved,
    openGitHubDialog, saveNexusProject, saveProject, setOpenMenu, setStatus, showCanvasError, withTreeSaving
  });
  const { exportAs } = useExport({ activeTree, setOpenMenu, setStatus, showCanvasError, svgRef });
  const { closeRequest, confirmCloseWithoutSaving, dirtyFileNames, requestCloseTreeTab, saveThenClose, setCloseRequest } = useCloseConfirmation({
    activeFileId, activeTree, closeTreeTab, fileTabs, saveCurrentFile, saveProject, treeTabs,
    updateEditor
  });
  const {
    cancelTreeTask, openPruneDialog, pruneActiveTree, pruneDialog, pruneDraft, rerootActiveTree,
    setPruneDialog, setPruneDraft, treeTask, updateActiveTreeNewick
  } = useTreeEditing({
    activeTree, collapsedNodes, datasets, newick, rotatedNodes,
    setOpenMenu, setStatus, showCanvasWarning, t, treeSource, treeStats, updateEditor
  });
  useSystemOpenFiles({ busy: Boolean(treeTask), openFilePath });
  const {
    applyAutoCollapse, collapseDialog, collapseDraft, collapsePreview, collapseTips, collapseTopological,
    selectCollapseAction, setCollapseDialog, setCollapseDraft
  } = useAutoCollapse({ collapsedNodeIds, setCollapsedNodeIds, setOpenMenu, setStatus, tree });
  const { liveColoredRanges, liveVisualDatasets } = useStyleDialogLiveItems({
    datasets, effectiveColoredRanges, settings, styleDialog, visualDatasets
  });
  const {
    addNodeToColoredRange, applyBranchDraft, applyCladeTextDraft, applyColoredStripDraft, applyLabelDraft,
    applyNodeDraft, applyRangeDraft
  } = useStyleDrafts({
    coloredStripDraftMemoryRef, datasets, effectiveColoredRanges, setDatasets, setSelectedDataset,
    setStatus, setStyleDialog, settings, styleDialog, tree, updateEditor
  });
  const { handleNodeMenuAction } = useNodeMenu({
    addNodeToColoredRange, cladeAnnotations: effectiveCladeAnnotations, coloredStripDraftMemoryRef, effectiveLabelStyles, newick,
    present: editorState.present, replaceEditorUpdate, setCollapsedNodeIds,
    setRotatedNodeIds, setStatus, setStyleDialog, settings, treeSource, updateActiveTreeNewick
  });
  useShortcuts({
    activeTreeId,
    canRedo: Boolean(activeTreeId && activeHistory.future.length),
    canUndo: Boolean(activeTreeId && activeHistory.past.length),
    onRedo: () => {
      redoEditor();
      setStatus(t("Redid adjustment"));
    },
    onUndo: () => {
      undoEditor();
      setStatus(t("Undid last adjustment"));
    },
    openFilesAs, requestCloseTreeTab, saveCurrentFile, saveProject, toggleFullscreen
  });
  useFileSwitchCleanup({
    activeFileId, setCanvasAlert, setDatasetDropTarget, setDatasetEditor, setDraggedDatasetId,
    setStyleDialog, setUnmatchedRowsDialog
  });

  const { mcp, mcpDialogOpen, renewMcpToken, setMcpDialogOpen, setMcpEnabled, setMcpPort } = useAutomationBridge({
    appVersion, dispatchEditor, editorState, setStatus, svgRef, t
  });

  const {
    checkForUpdates, checkOnStart, installUpdate, noticeHolder, setCheckOnStart, setUpdateDialogOpen, update, updateDialogOpen
  } = useAppUpdates({ t });

  useShowWindow();

  // Everything the layout and dialog components read from the app.
  const appContext = {
    aboutOpen, activeFile, activeHistory, answerLossySave, lossySave,
    applyAutoCollapse, collapseDialog, collapseDraft, collapsedNodeIds, collapsePreview, collapseTips, collapseTopological,
    selectCollapseAction, setCollapseDialog, setCollapseDraft, activeTree, activeTreeId, addInferredLegend,
    addManualLegend, addSupportLegend, alignLegends, appVersion, applyBranchDraft, applyColoredStripDraft,
    applyCladeTextDraft, applyDatasetEditor, applyLabelDraft, applyNodeDraft, applyRangeDraft, branchStats,
    branchStyles: effectiveBranchStyles,
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule,
    openStyleRules, removeStyleRule, styleRules, styleRulesOpen, tree, updateStyleRule,
    cancelTreeTask, canvasAlert, datasetGuideOpen, setDatasetGuideOpen, canvasScaleStore, canvasViewportStore, chooseTipSearchResult, cladeAnnotations: effectiveCladeAnnotations, clearCanvasAlertTimer,
    closeReplacePopover, closeRequest, confirmCloseWithoutSaving, dirtyFileNames, currentFileName, currentFileTrees,
    datasetDropTarget, datasetEditor, datasetElementModeById, datasets, deleteDataset, deleteLegend,
    dismissCanvasAlert, displayTree, draggedDatasetId, effectiveLabelStyles, effectiveNodeStyles,
    exportAs, fileTabs, mcp, mcpDialogOpen, renewMcpToken, setMcpDialogOpen, setMcpEnabled, setMcpPort, gitHubAvailable, gitHubDialog, openFromGitHub, saveToGitHub, setGitHubDialog, finishDatasetDrag, handleNodeMenuAction, hasActiveTree, importPayloads,
    isReplacePopoverClosing, legends, liveColoredRanges, liveVisualDatasets, moveDataset,
    moveDatasetByOffset, nodeLabelRange, nodeLabelRanges, notes, openDatasetEditor, openDatasetFiles,
    openFiles, openFilesAs, openMenu, openPruneDialog,
    addPickedFilesToCollection, addToCollection, canRevealFile, createCollection, datasetTypes, deleteLibraryCollection, exportLibraryArchive,
    importLibraryArchive, library, libraryAvailable, readLibraryArchiveFile,
    autoBackupAvailable, backupSettings, changeBackupSettings, chooseBackupFolder, setAutoBackup,
    libraryOpen, libraryPath, libraryStatus, locateFile, missingPaths, moveLibraryCollection, openLibraryFile, readLibraryNotes, refreshDatasetTypes,
    recentFiles, refreshMissingPaths, removeFromCollection, renameLibraryCollection, revealFile, revealLibrary, setLibraryOpen,
    showOpenFile,
    pruneActiveTree, pruneDialog, pruneDraft, readDroppedFiles, redoEditor,
    removeRecentFile, replaceAllTipLabels, replaceDraft, replaceNextTipLabel, replacePopoverVisible,
    requestCloseTreeTab, rerootActiveTree, saveAs, saveCurrentFile, saveThenClose, savingTreeIds,
    scheduleCanvasAlertDismiss, selectDatasetForEditing, selected, selectedDataset, selectedLegendId, selectLegendForEditing,
    selectedTipSearch, selectedTipSearchId, selectedTreeByFileRef, setAboutOpen,
    setCloseRequest, setDatasetDropTarget, setDatasetEditor,
    setDatasetElementModeById, setDraggedDatasetId, setNotes, setSettingsDatasetId, settingsDatasetId, setSettingsLegendId, settingsLegendId, supportLegend, toggleLegendVisibility, setOpenMenu, setPruneDialog,
    setPruneDraft, setReplaceCursorId, setReplaceDraft, setSelectedDataset, setSelectedLegendId,
    setSelectedTipSearchId, setSettings, setStatus, setStyleDialog,
    setUnmatchedRowsDialog, settings, showCanvasError, status, styleDialog, svgRef, t, timeTree,
    tipSearchHighlightStore, tipSearchOptions, tipSearchStore, toggleDatasetVisibility, toggleReplacePopover, toolbarRef, treeError,
    treeStats, treeSummaryById, treeTask, undoEditor, unmatchedRowsDialog,
    updateDatasetConfig, updateEditor, updateLegend,
    checkForUpdates, checkOnStart, installUpdate, noticeHolder, setCheckOnStart, setUpdateDialogOpen, update,
    updateDialogOpen,
    applyDatasetSheet, applyDatasetTable, closeDatasetSheet, datasetPreview, newDatasetOpen, openNewDatasetSheet,
    setDatasetPreview, setNewDatasetOpen, sheetDialog, sheetDialogStale, sheetDraftDataset,
    summarizeDatasetMatches
  };

  return (
    <AppContext.Provider value={appContext}>
      <main className="app" onDragOver={onDragOver} onDrop={onDrop}>
        {modalHolder}
        <Toolbar />

        <StyleRulesWindow />

        <Sidebar />

        <Workspace />

        <InspectorHost />

        <StatusBar />
      </main>
      <CloseConfirmDialog />
      <LossySaveDialog />
      <UnmatchedRowsDialog />
      <NodeStyleDialogHost />
      <DatasetSettingsDialog />
      <LegendSettingsDialog />
      <DatasetSourceDialog />
      <DatasetSheetDialog />
      <NewDatasetDialog />
      <AboutDialog />
      <DatasetGuideDialog />
      <PruneDialog />
      <AutoCollapseDialog />
      <TreeTaskDialog />
      <GitHubDialog />
      <McpDialog />
      <UpdateDialog />
      <LibraryDialog />
    </AppContext.Provider>
  );
}
