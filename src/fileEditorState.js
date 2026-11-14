export const editorFields = [
  "settings", "datasets", "selectedDataset", "collapsedNodeIds", "rotatedNodeIds",
  "coloredRanges", "branchStyles", "labelStyles", "nodeStyles", "legends", "notes"
];

// These edits point at nodes by their number in one tree, so each tree keeps its own copy.
// Everything else (settings, datasets, legends, notes) is shared by the trees of a file.
export const treeFields = ["collapsedNodeIds", "rotatedNodeIds", "coloredRanges", "branchStyles", "labelStyles", "nodeStyles"];

export function emptyTreeEditor() {
  return { collapsedNodeIds: new Set(), rotatedNodeIds: new Set(), coloredRanges: [], branchStyles: [], labelStyles: [], nodeStyles: [] };
}

export function activeFileId(snapshot) {
  const tree = snapshot.treeTabs.find((tab) => tab.id === snapshot.activeTreeId);
  return tree ? tree.fileId || tree.id : null;
}

function pick(snapshot, fields) {
  return Object.fromEntries(fields.map((field) => [field, snapshot[field]]));
}

// The editor fields for any open tree, whether or not it is the active one.
export function treeEditorFor(snapshot, treeId) {
  if (treeId === snapshot.activeTreeId) return pick(snapshot, treeFields);
  return snapshot.treeEditorStates?.[treeId] || emptyTreeEditor();
}

// Keep the working editor and its file/tree snapshots in the same history transaction.
// With restore: false (undo/redo), the fields given in `next` win over the stored copies.
// `next.treeEditorStates` may bring the edits of trees it adds (opening a multi-tree project).
export function reconcileFileEditorState(previous, next, { restore = true } = {}) {
  const previousFileId = activeFileId(previous);
  const nextFileId = activeFileId(next);
  const fileEditorStates = { ...previous.fileEditorStates };
  const treeEditorStates = { ...previous.treeEditorStates };
  const previousTreeIds = new Set(previous.treeTabs.map((tab) => tab.id));
  for (const [treeId, editor] of Object.entries(next.treeEditorStates || {})) {
    if (!previousTreeIds.has(treeId)) treeEditorStates[treeId] = editor;
  }
  if (previousFileId) fileEditorStates[previousFileId] = pick(previous, editorFields);
  if (previous.activeTreeId && previousFileId) treeEditorStates[previous.activeTreeId] = pick(previous, treeFields);

  let restored = restore && nextFileId !== previousFileId && fileEditorStates[nextFileId]
    ? { ...next, ...fileEditorStates[nextFileId] }
    : next;
  if (restore && next.activeTreeId && next.activeTreeId !== previous.activeTreeId) {
    if (treeEditorStates[next.activeTreeId]) {
      restored = { ...restored, ...treeEditorStates[next.activeTreeId] };
    } else if (nextFileId && nextFileId === previousFileId) {
      // First visit to another tree of the same file: start without the other tree's edits.
      restored = { ...restored, ...emptyTreeEditor() };
    }
  }
  if (nextFileId) fileEditorStates[nextFileId] = pick(restored, editorFields);
  if (nextFileId && restored.activeTreeId) treeEditorStates[restored.activeTreeId] = pick(restored, treeFields);

  const openFileIds = new Set(next.treeTabs.map((tab) => tab.fileId || tab.id));
  for (const id of Object.keys(fileEditorStates)) {
    if (!openFileIds.has(id)) delete fileEditorStates[id];
  }
  const openTreeIds = new Set(next.treeTabs.map((tab) => tab.id));
  for (const id of Object.keys(treeEditorStates)) {
    if (!openTreeIds.has(id)) delete treeEditorStates[id];
  }
  return { ...restored, fileEditorStates, treeEditorStates };
}
