import { activeFileId, editorFields, fileContent, reconcileFileEditorState } from "../fileEditorState.js";

// Snapshots share every part an edit leaves alone, so a long history costs little memory.
export const historyLimit = 200;

const emptyHistory = Object.freeze({ past: [], future: [] });

function fileOf(tab) {
  return tab.fileId || tab.id;
}

function markTreeDirty(snapshot, treeId) {
  if (!treeId) return snapshot;
  return {
    ...snapshot,
    treeTabs: snapshot.treeTabs.map((tab) => (tab.id === treeId ? { ...tab, isDirty: true } : tab))
  };
}

function withoutClosedFiles(histories, present) {
  const openFileIds = new Set(present.treeTabs.map(fileOf));
  return Object.fromEntries(Object.entries(histories).filter(([fileId]) => openFileIds.has(fileId)));
}

// Put one file back to how it was in `snapshot`, leaving every other open file as it is now.
function restoreFile(present, snapshot, fileId) {
  const restoredTabs = snapshot.treeTabs.filter((tab) => fileOf(tab) === fileId);
  const treeTabs = [];
  let inserted = false;
  for (const tab of present.treeTabs) {
    if (fileOf(tab) !== fileId) {
      treeTabs.push(tab);
    } else if (!inserted) {
      treeTabs.push(...restoredTabs);
      inserted = true;
    }
  }
  if (!inserted) treeTabs.push(...restoredTabs);
  const fields = Object.fromEntries(editorFields.map((field) => [field, snapshot[field]]));
  return reconcileFileEditorState(
    present,
    { ...present, ...fields, treeTabs, activeTreeId: snapshot.activeTreeId },
    { restore: false }
  );
}

/**
 * @param {import("../model/types.js").EditorHistoryState} state
 * @returns {import("../model/types.js").FileHistory}
 */
export function historyForActiveFile(state) {
  const fileId = state.present.activeTreeId ? activeFileId(state.present) : null;
  return (fileId && state.histories?.[fileId]) || emptyHistory;
}

// Each open file has its own undo/redo history. Only edits are recorded: switching tabs,
// selecting, opening and closing files, and automatic adjustments (preserveDirty) are not.
/**
 * @param {{ isEqual: (a: any, b: any) => boolean }} options
 * @returns {(state: import("../model/types.js").EditorHistoryState, action: { type: string, [key: string]: any }) => import("../model/types.js").EditorHistoryState}
 */
export function createEditorHistoryReducer({ isEqual }) {
  return function editorHistoryReducer(state, action) {
    const histories = state.histories || {};

    if (action.type === "sync-tree-file") {
      // savedPresent: the state that was written. An edit made while it was being saved is not in
      // the file, so the file stays unsaved.
      const savedTab = action.savedPresent && state.present.treeTabs.find((tab) => tab.id === action.treeId);
      const editedMeanwhile = Boolean(savedTab)
        && !isEqual(fileContent(action.savedPresent, fileOf(savedTab)), fileContent(state.present, fileOf(savedTab)));
      const sync = (snapshot, isPresent = false) => ({
        ...snapshot,
        treeTabs: snapshot.treeTabs.map((tab) => (
          tab.id === action.treeId
            ? { ...tab, ...action.file, ...(action.markSaved ? { isDirty: !isPresent || editedMeanwhile } : {}) }
            : tab
        ))
      });
      return {
        present: sync(state.present, true),
        histories: Object.fromEntries(Object.entries(histories).map(([fileId, history]) => [
          fileId,
          { past: history.past.map((snapshot) => sync(snapshot)), future: history.future.map((snapshot) => sync(snapshot)) }
        ]))
      };
    }

    // A state computed with this reducer outside React (the automation bridge, which needs the
    // result at once), taken as it is.
    if (action.type === "replace") return action.state;

    if (action.type === "navigate" || (action.type === "set" && action.preserveDirty)) {
      const present = reconcileFileEditorState(state.present, action.update(state.present));
      return { present, histories: withoutClosedFiles(histories, present) };
    }

    if (action.type === "set") {
      const next = reconcileFileEditorState(state.present, action.update(state.present));
      if (isEqual(next, state.present)) return state;
      const present = markTreeDirty(next, state.present.activeTreeId);
      const fileId = state.present.activeTreeId ? activeFileId(state.present) : null;
      if (!fileId) return { present, histories: withoutClosedFiles(histories, present) };
      const history = histories[fileId] || emptyHistory;
      return {
        present,
        histories: withoutClosedFiles({
          ...histories,
          [fileId]: { past: [...history.past, state.present].slice(-historyLimit), future: [] }
        }, present)
      };
    }

    if (action.type === "undo" || action.type === "redo") {
      const fileId = state.present.activeTreeId ? activeFileId(state.present) : null;
      const history = fileId ? histories[fileId] : null;
      const source = action.type === "undo" ? history?.past : history?.future;
      if (!source?.length) return state;
      const snapshot = action.type === "undo" ? source[source.length - 1] : source[0];
      const nextHistory = action.type === "undo"
        ? { past: history.past.slice(0, -1), future: [state.present, ...history.future].slice(0, historyLimit) }
        : { past: [...history.past, state.present].slice(-historyLimit), future: history.future.slice(1) };
      return {
        present: restoreFile(state.present, snapshot, fileId),
        histories: { ...histories, [fileId]: nextHistory }
      };
    }

    return state;
  };
}
