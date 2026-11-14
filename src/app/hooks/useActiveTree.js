import { useEffect, useMemo, useRef } from "react";
import { annotationsFromNewick, normalizeCladeAnnotations } from "../../cladeAnnotations.js";
import { groupTreeFiles } from "../../treeFiles.js";
import { resolveStateUpdate } from "../../state/editorState.js";

// The active file and tree tab, and their names and paths.
export function useActiveTree({ activeTreeId, treeTabs, updateEditor }) {
  const activeTree = treeTabs.find((item) => item.id === activeTreeId) || null;

  const fileTabs = useMemo(() => groupTreeFiles(treeTabs), [treeTabs]);

  const activeFile = fileTabs.find((file) => file.id === (activeTree?.fileId || activeTree?.id));

  const currentFileTrees = activeFile?.trees || [];

  const activeFileId = activeFile?.id || null;

  const selectedTreeByFileRef = useRef(new Map());

  useEffect(() => {
    if (activeFile && activeTreeId) selectedTreeByFileRef.current.set(activeFile.id, activeTreeId);
    const openFileIds = new Set(fileTabs.map((file) => file.id));
    for (const id of selectedTreeByFileRef.current.keys()) {
      if (!openFileIds.has(id)) selectedTreeByFileRef.current.delete(id);
    }
  }, [activeFile, activeTreeId, fileTabs]);

  const hasActiveTree = Boolean(activeTree);

  const newick = activeTree?.newick || "";

  const cladeAnnotations = useMemo(() => normalizeCladeAnnotations(activeTree?.cladeAnnotations ?? annotationsFromNewick(newick)), [activeTree?.cladeAnnotations, newick]);

  const setCladeAnnotations = (update) => updateEditor((present) => ({
    ...present,
    treeTabs: present.treeTabs.map((tab) => tab.id === present.activeTreeId
      ? { ...tab, cladeAnnotations: normalizeCladeAnnotations(resolveStateUpdate(update, cladeAnnotations)) }
      : tab)
  }));

  const treeName = activeTree?.name || "No tree open";

  const treeSource = activeTree?.source || "";

  const currentFileName = activeTree?.fileName || treeName;


  return {
    activeFile, activeFileId, activeTree, cladeAnnotations, currentFileName, currentFileTrees,
    fileTabs, hasActiveTree, newick, selectedTreeByFileRef, setCladeAnnotations, treeName,
    treeSource
  };
}
