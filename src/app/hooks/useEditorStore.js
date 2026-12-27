import { useReducer } from "react";
import { createDefaultSettings } from "../../model/settings.js";
import { editorHistoryReducer, resolveStateUpdate } from "../../state/editorState.js";
import { historyForActiveFile } from "../../state/editorHistory.js";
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
      collapsedNodes: [],
      rotatedNodes: [],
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
    collapsedNodes,
    rotatedNodes,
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

  const setDatasets = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, datasets: resolveStateUpdate(update, present.datasets) })
  });

  const setSelectedDataset = (update) => dispatchEditor({
    type: "set",
    update: (present) => ({ ...present, selectedDataset: resolveStateUpdate(update, present.selectedDataset) }),
    preserveDirty: true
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
    activeHistory, activeTreeId, collapsedNodes, datasets, dispatchEditor, editorState, legends,
    notes, redoEditor, replaceEditorUpdate, rotatedNodes, selectedDataset,
    setDatasets, setLegends, setNotes, setSelectedDataset, setSettings, settings, t, treeTabs,
    undoEditor, updateEditor
  };
}
