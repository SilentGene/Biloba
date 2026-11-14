import { useRef, useState } from "react";
import { annotationsFromNewick, remapCladeAnnotations } from "../../cladeAnnotations.js";
import { countDroppedEdits, describeDroppedEdits } from "../../state/droppedEdits.js";
import { createNodeMatcher } from "../../model/nodeMatching.js";
import { cachedNewickTree, inferNewickRooted } from "../../io/newick.js";
import { rerootMethods } from "../../rerooting.js";
import { runTreeTask, TaskCancelledError } from "../../workers/treeTaskClient.js";

// Rerooting and pruning the active tree.
export function useTreeEditing({
  activeTree, branchStyles, collapsedNodeIds, coloredRanges, labelStyles, newick, nodeStyles,
  rotatedNodeIds, setOpenMenu, setStatus, showCanvasWarning, treeSource, treeStats, updateEditor
}) {
  const [pruneDialog, setPruneDialog] = useState(null);

  const [pruneDraft, setPruneDraft] = useState({ percent: 50, tips: 3 });

  // The slow operation running in the background: { label, progress, shown }. Only one at a time.
  const [treeTask, setTreeTask] = useState(null);
  const treeTaskRef = useRef(null);
  const activeTreeIdRef = useRef(null);
  activeTreeIdRef.current = activeTree?.id ?? null;

  // Run a reroot or prune in a worker. The progress dialog appears only if it takes a while; it
  // also keeps the tree from being edited meanwhile. Resolves to null when cancelled, and fails
  // if another tree became active before the dialog appeared.
  async function runInBackground(label, task, args) {
    if (treeTaskRef.current) return null;
    const treeId = activeTreeIdRef.current;
    const run = runTreeTask(task, args, {
      onProgress: (progress) => setTreeTask((value) => (value ? { ...value, progress } : value))
    });
    treeTaskRef.current = run;
    setTreeTask({ label, progress: 0, shown: false });
    const showTimer = setTimeout(() => setTreeTask((value) => (value ? { ...value, shown: true } : value)), 300);
    try {
      const result = await run.promise;
      if (activeTreeIdRef.current !== treeId) throw new Error("another tree was selected meanwhile; nothing was changed");
      return result;
    } catch (error) {
      if (error instanceof TaskCancelledError) return null;
      throw error;
    } finally {
      clearTimeout(showTimer);
      treeTaskRef.current = null;
      setTreeTask(null);
    }
  }

  function cancelTreeTask() {
    treeTaskRef.current?.cancel();
  }

  // Replace the active tree's structure (reroot, prune). Edits that point at nodes are kept only
  // where they can be matched to the new tree; anything dropped is reported.
  function updateActiveTreeNewick(nextNewick, sourceLabel = treeSource, options = {}) {
    const previousNewick = newick;
    // Node numbers change when the tree is rebuilt; follow each node by its tips instead.
    let match = () => null;
    try {
      match = createNodeMatcher(cachedNewickTree(previousNewick), cachedNewickTree(nextNewick));
    } catch (error) {
      console.error("Could not match nodes after changing the tree", error);
    }
    const mapIds = (ids) => new Set([...ids].map(match).filter(Boolean));
    const mapStyles = (styles) => styles
      .map((style) => ({ ...style, nodeId: match(style.nodeId) }))
      .filter((style) => style.nodeId);
    const nextTreeEdits = {
      collapsedNodeIds: mapIds(collapsedNodeIds),
      rotatedNodeIds: mapIds(rotatedNodeIds),
      coloredRanges: coloredRanges
        .map((range) => ({ ...range, nodeIds: (range.nodeIds || []).map(match).filter(Boolean) }))
        .filter((range) => range.nodeIds.length),
      branchStyles: mapStyles(branchStyles),
      labelStyles: mapStyles(labelStyles),
      nodeStyles: mapStyles(nodeStyles)
    };
    updateEditor((present) => ({
      ...present,
      treeTabs: present.treeTabs.map((tab) => (
        tab.id === present.activeTreeId
          ? { ...tab, cladeAnnotations: remapCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(previousNewick), previousNewick, nextNewick), newick: nextNewick, source: sourceLabel, rooted: options.rooted ?? tab.rooted ?? inferNewickRooted(nextNewick) }
          : tab
      )),
      ...nextTreeEdits
    }));
    const dropped = describeDroppedEdits(countDroppedEdits(
      { collapsedNodeIds, rotatedNodeIds, coloredRanges, branchStyles, labelStyles, nodeStyles },
      nextTreeEdits
    ));
    if (dropped) showCanvasWarning("Some edits were removed", dropped);
  }

  async function rerootActiveTree(method) {
    setOpenMenu(null);
    if (!activeTree) {
      setStatus("Open a tree before rerooting");
      return;
    }
    const option = rerootMethods.find((item) => item.id === method);
    const label = option?.label || method;
    try {
      const outcome = await runInBackground(`Rerooting: ${label}`, "reroot", { newick, method });
      if (!outcome) {
        setStatus(`Rerooting cancelled`);
        return;
      }
      updateActiveTreeNewick(outcome.newick, `${treeSource} (rerooted: ${label})`, { rooted: true });
      setStatus(`Rerooted tree using ${label}`);
    } catch (error) {
      setStatus(`Could not reroot using ${label}: ${error.message}`);
    }
  }

  function openPruneDialog(mode) {
    setOpenMenu(null);
    if (!activeTree) {
      setStatus("Open a tree before pruning");
      return;
    }
    setPruneDraft((value) => ({
      ...value,
      tips: Math.max(3, Math.min(treeStats.leaves - 1, Math.ceil(treeStats.leaves / 2)))
    }));
    setPruneDialog(mode);
  }

  async function pruneActiveTree() {
    if (!activeTree || !pruneDialog) return;
    const keepPercent = Number(pruneDraft.percent);
    if (pruneDialog === "percent" && (!Number.isFinite(keepPercent) || keepPercent <= 0 || keepPercent >= 100)) {
      setStatus("Choose a keep percentage between 1 and 99");
      return;
    }
    const targetTips = Math.round(Number(pruneDraft.tips));
    if (pruneDialog === "tips" && (!Number.isFinite(targetTips) || targetTips < 3)) {
      setStatus("Treemmer pruning needs a target of at least 3 tips");
      return;
    }
    if (pruneDialog === "tips" && targetTips >= treeStats.leaves) {
      setStatus("Choose a pruning target smaller than the current tip count");
      return;
    }
    try {
      setPruneDialog(null);
      const result = await runInBackground("Reducing with Treemmer", "prune", {
        newick,
        options: pruneDialog === "percent" ? { targetRelativeTreeLength: keepPercent / 100 } : { targetTips }
      });
      if (!result) {
        setStatus("Reducing cancelled");
        return;
      }
      updateActiveTreeNewick(result.newick, `${treeSource} (pruned: Treemmer ${result.remainingTips} tips)`);
      const rtl = result.relativeTreeLength === null ? "" : `, RTL ${(result.relativeTreeLength * 100).toFixed(1)}%`;
      setStatus(`Treemmer pruned ${result.prunedTips.toLocaleString()} tips; ${result.remainingTips.toLocaleString()} tips remain${rtl}`);
    } catch (error) {
      setStatus(`Could not prune with Treemmer: ${error.message}`);
    }
  }

  return {
    cancelTreeTask, openPruneDialog, pruneActiveTree, pruneDialog, pruneDraft, rerootActiveTree,
    setPruneDialog, setPruneDraft, treeTask, updateActiveTreeNewick
  };
}
