import { Modal } from "antd";
import { useRef, useState } from "react";
import { planTreeRebuild } from "../../state/treeRebuild.js";
import { rerootMethods } from "../../rerooting.js";
import { runTreeTask, TaskCancelledError } from "../../workers/treeTaskClient.js";

// Rerooting and pruning the active tree.
export function useTreeEditing({
  activeTree, collapsedNodes, datasets, newick, rotatedNodes, setOpenMenu, setStatus, showCanvasWarning, t, treeSource, treeStats, updateEditor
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

  // Asks before dataset rows naming nodes by id ("n-12") are changed to the new tree's ids.
  function confirmDatasetNodeIds(changes) {
    if (!changes.length) return Promise.resolve(true);
    const lines = changes.map(({ name, changed, removed }) => (removed
      ? t("{name}: {changed} rows get new node ids, {removed} rows are removed (their node is gone)", { name, changed, removed })
      : t("{name}: {changed} rows get new node ids", { name, changed })));
    return new Promise((resolve) => {
      Modal.confirm({
        title: t("Change node ids in datasets?"),
        content: (
          <>
            <p>{t("Changing the tree changes its node ids. These datasets name nodes by id, so their rows will be changed to follow the tree:")}</p>
            <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
            <p>{t("Continue? Cancel leaves the tree as it is.")}</p>
          </>
        ),
        okText: t("Continue"),
        cancelText: t("Cancel"),
        onOk: () => resolve(true),
        onCancel: () => resolve(false)
      });
    });
  }

  // Replace the active tree's structure (reroot, prune). Edits that point at nodes are kept only
  // where they can be matched to the new tree; anything dropped is reported. Datasets naming nodes
  // by tips are matched to the new tree as it is shown; rows naming nodes by id are changed to the
  // new ids after the user agrees. Resolves to false when the user cancels (nothing changes).
  async function updateActiveTreeNewick(nextNewick, sourceLabel = treeSource, options = {}) {
    const plan = planTreeRebuild({ newick, collapsedNodes, rotatedNodes, datasets }, nextNewick, { source: sourceLabel, rooted: options.rooted });
    if (!(await confirmDatasetNodeIds(plan.datasetChanges))) return false;
    updateEditor(plan.update);
    if (plan.dropped) showCanvasWarning("Some edits are no longer shown", plan.dropped);
    return true;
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
      if (!(await updateActiveTreeNewick(outcome.newick, `${treeSource} (rerooted: ${label})`, { rooted: true }))) {
        setStatus(`Rerooting cancelled`);
        return;
      }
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
      if (!(await updateActiveTreeNewick(result.newick, `${treeSource} (pruned: Treemmer ${result.remainingTips} tips)`))) {
        setStatus("Reducing cancelled");
        return;
      }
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
