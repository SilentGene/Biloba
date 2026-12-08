import { useEffect, useMemo, useRef } from "react";
import { annotationsFromNewick, normalizeCladeAnnotations } from "../../cladeAnnotations.js";
import { groupTreeFiles } from "../../treeFiles.js";
import { resolveStateUpdate } from "../../state/editorState.js";
import { cachedNewickTree } from "../../io/newick.js";
import { nodeIdsFromRefs, refsWithIdChanges } from "../../state/nodeSets.js";
import { t } from "../../i18nCore.js";

// The active file and tree tab, their names and paths, and the nodes collapsed or rotated in it.
export function useActiveTree({ activeTreeId, collapsedNodes, rotatedNodes, treeTabs, updateEditor }) {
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

  // The file's collapsed / rotated nodes (named by tips) as node ids of this tree.
  const parsedTree = useMemo(() => {
    try {
      return newick ? cachedNewickTree(newick) : null;
    } catch {
      return null;
    }
  }, [newick]);
  const collapsedNodeIds = useMemo(() => nodeIdsFromRefs(parsedTree, collapsedNodes), [collapsedNodes, parsedTree]);
  const rotatedNodeIds = useMemo(() => nodeIdsFromRefs(parsedTree, rotatedNodes), [parsedTree, rotatedNodes]);
  const nodeSetSetter = (field) => (update) => updateEditor((present) => {
    const before = nodeIdsFromRefs(parsedTree, present[field]);
    const after = resolveStateUpdate(update, before);
    return { ...present, [field]: refsWithIdChanges(parsedTree, present[field], before, after) };
  });
  const setCollapsedNodeIds = nodeSetSetter("collapsedNodes");
  const setRotatedNodeIds = nodeSetSetter("rotatedNodes");

  const cladeAnnotations = useMemo(() => normalizeCladeAnnotations(activeTree?.cladeAnnotations ?? annotationsFromNewick(newick)), [activeTree?.cladeAnnotations, newick]);


  const treeName = activeTree?.name || t("No tree open");

  const treeSource = activeTree?.source || "";

  const currentFileName = activeTree?.fileName || treeName;


  return {
    activeFile, activeFileId, activeTree, cladeAnnotations, collapsedNodeIds, currentFileName, currentFileTrees,
    fileTabs, hasActiveTree, newick, rotatedNodeIds, selectedTreeByFileRef, setCollapsedNodeIds,
    setRotatedNodeIds, treeName, treeSource
  };
}
