// The editor fields of one file, shared by all of its trees. Collapsed and rotated nodes are named
// by tips (io/nodeRefs.js), so the same list applies to every tree; styles come from datasets.
export const editorFields = [
  "settings", "datasets", "selectedDataset", "collapsedNodes", "rotatedNodes", "legends", "notes"
];

export function activeFileId(snapshot) {
  const tree = snapshot.treeTabs.find((tab) => tab.id === snapshot.activeTreeId);
  return tree ? tree.fileId || tree.id : null;
}

function pick(snapshot, fields) {
  return Object.fromEntries(fields.map((field) => [field, snapshot[field]]));
}

/**
 * What saving one open file writes: its trees and shared edits, whether the file is shown or not.
 * @param {any} snapshot
 * @param {string} fileId
 */
export function fileContent(snapshot, fileId) {
  const fields = activeFileId(snapshot) === fileId ? snapshot : snapshot.fileEditorStates?.[fileId] || {};
  return {
    ...pick(fields, editorFields.filter((field) => field !== "selectedDataset")),
    trees: snapshot.treeTabs
      .filter((tab) => (tab.fileId || tab.id) === fileId)
      .map((tab) => pick(tab, ["id", "name", "newick", "rooted", "cladeAnnotations"]))
  };
}

// Keep the working editor and its per-file snapshots in the same history transaction.
// With restore: false (undo/redo), the fields given in `next` win over the stored copies.
export function reconcileFileEditorState(previous, next, { restore = true } = {}) {
  const previousFileId = activeFileId(previous);
  const nextFileId = activeFileId(next);
  const fileEditorStates = { ...previous.fileEditorStates };
  if (previousFileId) fileEditorStates[previousFileId] = pick(previous, editorFields);

  const restored = restore && nextFileId !== previousFileId && fileEditorStates[nextFileId]
    ? { ...next, ...fileEditorStates[nextFileId] }
    : next;
  if (nextFileId) fileEditorStates[nextFileId] = pick(restored, editorFields);

  const openFileIds = new Set(next.treeTabs.map((tab) => tab.fileId || tab.id));
  for (const id of Object.keys(fileEditorStates)) {
    if (!openFileIds.has(id)) delete fileEditorStates[id];
  }
  return { ...restored, fileEditorStates };
}
