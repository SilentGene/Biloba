import { useMemo, useRef } from "react";
import {
  cloneTreeForView,
  collectNodeLabelRange,
  collectTree,
  emptyNodeLabelRange,
  emptyTreeStats
} from "../../model/tree.js";
import { defaultSettings } from "../../model/settings.js";
import { cachedNewickTree, newickSummary } from "../../io/newick.js";
import { datasetShownInLayout } from "../../datasets/tracks.js";
import { liveRuleEffects, manualStyleDatasetIds, orderStylesWithRules } from "../../datasets/labelRules.js";

// The parsed tree and everything derived from it (statistics, label ranges, styles in effect).
// styleRulesDraft: { labelRows, symbolRows } of the open Style rules window, shown instead of the saved rules.
export function useTreeData({
  activeTree, collapsedNodeIds, coloredRanges, datasets, labelStyles, newick, nodeStyles,
  rotatedNodeIds, selectedDataset, settings, styleRulesDraft = null, treeTabs
}) {
  const { tree, treeError } = useMemo(() => {
    if (!activeTree) return { tree: null, treeError: null };
    try {
      return { tree: cachedNewickTree(newick), treeError: null };
    } catch (error) {
      return { tree: null, treeError: error.message || String(error) };
    }
  }, [activeTree, newick]);

  const displayTree = useMemo(
    () => tree ? cloneTreeForView(tree, settings.leafSorting, { collapsedNodeIds, rotatedNodeIds }) : null,
    [tree, settings.leafSorting, collapsedNodeIds, rotatedNodeIds]
  );

  const treeStats = useMemo(() => displayTree ? collectTree(displayTree) : emptyTreeStats, [displayTree]);

  const treeSummaries = useMemo(
    () => treeTabs.map((tab) => ({ id: tab.id, ...newickSummary(tab.newick) })),
    [treeTabs]
  );

  const treeSummaryById = useMemo(
    () => new Map(treeSummaries.map((summary) => [summary.id, summary])),
    [treeSummaries]
  );

  const branchStats = useMemo(() => {
    const branchLengths = treeStats.rows.map((node) => node.length).filter((length) => Number.isFinite(length) && length > 0);
    const maxDepth = treeStats.rows.reduce((max, node) => Math.max(max, node.distance || 0), 0);
    const meanBranch = branchLengths.length ? branchLengths.reduce((sum, length) => sum + length, 0) / branchLengths.length : 0;
    return { maxDepth, meanBranch };
  }, [treeStats]);

  const nodeLabelRange = useMemo(
    () => displayTree ? collectNodeLabelRange(displayTree, settings.nodeLabelSource) : emptyNodeLabelRange,
    [displayTree, settings.nodeLabelSource]
  );

  const nodeLabelRanges = useMemo(() => ({
    bootstrap: displayTree ? collectNodeLabelRange(displayTree, "bootstrap") : emptyNodeLabelRange,
    "sh-alrt": displayTree ? collectNodeLabelRange(displayTree, "sh-alrt") : emptyNodeLabelRange,
    "branch-length": displayTree ? collectNodeLabelRange(displayTree, "branch-length") : emptyNodeLabelRange,
    "node-id": displayTree ? collectNodeLabelRange(displayTree, "node-id") : emptyNodeLabelRange
  }), [displayTree]);

  const selected = datasets.find((dataset) => dataset.id === selectedDataset) || null;

  const nodeLabelAutoRangeRef = useRef({
    source: defaultSettings.nodeLabelSource,
    min: defaultSettings.nodeLabelMin,
    max: defaultSettings.nodeLabelMax
  });

  const visualDatasets = useMemo(() => datasets.filter((dataset) => (
    dataset.enabled
      && !["LEAF_LABEL", "NODE", "COLORED_RANGE"].includes(dataset.type)
      && datasetShownInLayout(dataset, settings.layout)
  )), [datasets, settings.layout]);

  const { labelColor, labelSize } = settings;

  // Style rules and the node symbol / branch columns of leaf_label datasets, matched to this tree.
  const liveEffects = useMemo(
    () => liveRuleEffects({ datasets, tree, settings: { labelColor, labelSize }, draft: styleRulesDraft }),
    [datasets, labelColor, labelSize, styleRulesDraft, tree]
  );

  const manualDatasetIds = useMemo(() => manualStyleDatasetIds(datasets), [datasets]);

  const effectiveLabelStyles = useMemo(() => {
    const enabledDatasetIds = new Set(datasets.filter((dataset) => dataset.enabled).map((dataset) => dataset.id));
    const stored = labelStyles.filter((style) => !style.sourceDatasetId || enabledDatasetIds.has(style.sourceDatasetId));
    return orderStylesWithRules(stored, liveEffects.labelStyles, manualDatasetIds);
  }, [datasets, labelStyles, liveEffects, manualDatasetIds]);

  const effectiveNodeStyles = useMemo(() => {
    const enabledDatasetIds = new Set(datasets.filter((dataset) => dataset.enabled).map((dataset) => dataset.id));
    const stored = nodeStyles.filter((style) => !style.sourceDatasetId || enabledDatasetIds.has(style.sourceDatasetId));
    return orderStylesWithRules(stored, liveEffects.nodeStyles, manualDatasetIds);
  }, [datasets, liveEffects, manualDatasetIds, nodeStyles]);


  const effectiveColoredRanges = useMemo(() => {
    const enabledDatasetIds = new Set(datasets.filter((dataset) => dataset.enabled).map((dataset) => dataset.id));
    return coloredRanges.filter((range) => !range.sourceDatasetId || enabledDatasetIds.has(range.sourceDatasetId));
  }, [coloredRanges, datasets]);

  return {
    branchStats, displayTree, effectiveColoredRanges, effectiveLabelStyles,
    effectiveNodeStyles, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, selected, tree, treeError, treeStats,
    treeSummaryById, visualDatasets
  };
}
