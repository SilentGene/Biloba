import { useReducer } from "react";
import { createDefaultSettings } from "../../model/settings.js";
import { editorHistoryReducer, resolveStateUpdate } from "../../state/editorState.js";
import { historyForActiveFile } from "../../state/editorHistory.js";
import { normalizeBranchStyles, normalizeColoredRanges, normalizeLabelStyles, normalizeNodeStyles } from "../../model/styles.js";
import { normalizeLegends } from "../../model/legends.js";
import { useLanguage } from "../../i18n.jsx";

// The undo-able editor state of every open file, with one setter per field.
export function useEditorStore() {
  const { t } = useLanguage();

  const [editorState, dispatchEditor] = useReducer(editorHistoryReducer, {
    present: {
      treeTabs: [],
      activeTreeId: null,
      settings: createDefaultSettings(),
      datasets: [],
      selectedDataset: null,
      collapsedNodeIds: new Set(),
      rotatedNodeIds: new Set(),
      coloredRanges: [],
      branchStyles: [],
      labelStyles: [],
      nodeStyles: [],
      legends: [],
      notes: ""
    },
    histories: {}
  });

  const {
    treeTabs,
    activeTreeId,
    settings,
    datasets,
    selectedDataset,
    collapsedNodeIds,
    rotatedNodeIds,
    coloredRanges,
    branchStyles,
    labelStyles,
    nodeStyles,
    legends,
    notes
  } = editorState.present;

  const updateEditor = (update, options = {}) => dispatchEditor({
    type: "set",
    update,
    preserveDirty: options.preserveDirty === true
  });

  const replaceEditorUpdate = (update) => dispatchEditor({ type: "navigate", update });

  const activeHistory = historyForActiveFile(editorState);

  const setSettings = (update, options = {}) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, settings: resolveStateUpdate(update, present.settings) }),
    preserveDirty: options.preserveDirty === true
  });

  const replaceEditorState = (getPatch) => replaceEditorUpdate((present) => {
    const patch = typeof getPatch === "function" ? getPatch(present) : getPatch;
    return {
      treeTabs: patch.treeTabs || [],
      activeTreeId: patch.activeTreeId || patch.treeTabs?.[0]?.id || null,
      settings: patch.settings || createDefaultSettings(),
      datasets: patch.datasets || [],
      selectedDataset: patch.selectedDataset || patch.datasets?.[0]?.id || null,
      collapsedNodeIds: patch.collapsedNodeIds || new Set(),
      rotatedNodeIds: patch.rotatedNodeIds || new Set(),
      coloredRanges: normalizeColoredRanges(patch.coloredRanges || []),
      branchStyles: normalizeBranchStyles(patch.branchStyles || []),
      labelStyles: normalizeLabelStyles(patch.labelStyles || []),
      nodeStyles: normalizeNodeStyles(patch.nodeStyles || []),
      legends: normalizeLegends(patch.legends || []),
      notes: patch.notes || "",
      // Edits of the other trees a patch adds (a multi-tree project).
      treeEditorStates: patch.treeEditorStates || {}
    };
  });

  const setDatasets = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, datasets: resolveStateUpdate(update, present.datasets) })
  });

  const setSelectedDataset = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, selectedDataset: resolveStateUpdate(update, present.selectedDataset) }),
    preserveDirty: true
  });

  const setCollapsedNodeIds = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, collapsedNodeIds: resolveStateUpdate(update, present.collapsedNodeIds) })
  });

  const setRotatedNodeIds = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, rotatedNodeIds: resolveStateUpdate(update, present.rotatedNodeIds) })
  });

  const setColoredRanges = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, coloredRanges: resolveStateUpdate(update, present.coloredRanges) })
  });

  const setBranchStyles = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, branchStyles: resolveStateUpdate(update, present.branchStyles) })
  });

  const setLabelStyles = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, labelStyles: resolveStateUpdate(update, present.labelStyles) })
  });

  const setNodeStyles = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, nodeStyles: resolveStateUpdate(update, present.nodeStyles) })
  });

  const setLegends = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, legends: resolveStateUpdate(update, present.legends || []) })
  });

  const setNotes = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, notes: resolveStateUpdate(update, present.notes || "") })
  });

  const undoEditor = () => dispatchEditor({ type: "undo" });

  const redoEditor = () => dispatchEditor({ type: "redo" });

  return {
    activeHistory, activeTreeId, branchStyles, collapsedNodeIds, coloredRanges, datasets,
    dispatchEditor, editorState, labelStyles, legends, nodeStyles, notes, redoEditor,
    replaceEditorState, replaceEditorUpdate, rotatedNodeIds, selectedDataset, setBranchStyles,
    setCollapsedNodeIds, setColoredRanges, setDatasets, setLabelStyles, setLegends, setNodeStyles,
    setNotes, setRotatedNodeIds, setSelectedDataset, setSettings, settings, t, treeTabs, undoEditor,
    updateEditor
  };
}
