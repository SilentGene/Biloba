import { useMemo, useRef, useState } from "react";
import {
  cloneTreeForView,
  collectNodeLabelRange,
  collectTree,
  emptyNodeLabelRange,
  emptyTreeStats
} from "../../model/tree.js";
import { defaultSettings } from "../../model/settings.js";
import { intervalMismatch, intervalsMismatched, isTimeTree, nodeAgeIntervals, resolvedIntervalKey, timeScale, timeTreeInfo } from "../../model/timeTree.js";
import { cachedNewickTree, newickSummary } from "../../io/newick.js";
import { datasetShownInLayout } from "../../datasets/tracks.js";
import { liveRuleEffects, manualStyleDatasetIds, orderStylesWithRules } from "../../datasets/labelRules.js";
import { datasetEffects, styleDatasetTypes } from "../../datasets/effects.js";
import { normalizeCladeAnnotations } from "../../cladeAnnotations.js";

// The parsed tree and everything derived from it (statistics, label ranges, styles in effect).
// styleRulesDraft: { labelRows, symbolRows } of the open Style rules window, shown instead of the saved rules.
// styleDatasets: the datasets with an open node style dialog's draft applied, styling the tree instead
// of `datasets` (which stay what the dataset list and inspector show).
export function useTreeData({
  activeTree, cladeAnnotations, collapsedNodeIds, datasets, newick, rotatedNodeIds, selectedDataset,
  settings, styleDatasets = null, styleRulesDraft = null, treeTabs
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

  // Whether the tree is shown as a time tree, its node ages and how they are shown (model/timeTree.js).
  // Ages come from the whole tree, so collapsing a clade does not change them.
  const timeInfo = useMemo(() => timeTreeInfo(tree), [tree]);
  const {
    branchLengthsAreTime, nodeBarSource, nodeLabelDecimals, timeDirection, timeOffset, timeRootAge,
    timeScaleFactor, timeScaleMode, timeUnit
  } = settings;
  const timeTree = useMemo(() => {
    const active = isTimeTree(timeInfo, branchLengthsAreTime);
    const scale = timeScale(timeInfo, { timeScaleMode, timeScaleFactor, timeRootAge, timeDirection, timeOffset });
    const intervalKey = resolvedIntervalKey(timeInfo, nodeBarSource);
    return {
      info: timeInfo,
      active,
      scale,
      intervalKey,
      // Age intervals by node id, from the whole tree (node bars).
      intervals: active ? nodeAgeIntervals(tree, intervalKey) : null,
      unit: timeUnit || "",
      // Most intervals do not hold their node's age: branch lengths and intervals differ in units.
      mismatch: intervalsMismatched(intervalMismatch(tree, intervalKey)),
      // What branch labels need for node ages and decimals (model/tree.js NodeValueContext).
      nodeValueContext: {
        ages: active ? timeInfo.ages : null,
        scale: active ? scale : null,
        intervalKey: active ? intervalKey : null,
        decimals: nodeLabelDecimals ?? null
      }
    };
  }, [branchLengthsAreTime, nodeBarSource, nodeLabelDecimals, timeDirection, timeInfo, timeOffset, timeRootAge, timeScaleFactor, timeScaleMode, timeUnit, tree]);
  const { nodeValueContext } = timeTree;

  const nodeLabelRange = useMemo(
    () => displayTree ? collectNodeLabelRange(displayTree, settings.nodeLabelSource, nodeValueContext) : emptyNodeLabelRange,
    [displayTree, nodeValueContext, settings.nodeLabelSource]
  );

  const nodeLabelRanges = useMemo(() => ({
    bootstrap: displayTree ? collectNodeLabelRange(displayTree, "bootstrap") : emptyNodeLabelRange,
    "sh-alrt": displayTree ? collectNodeLabelRange(displayTree, "sh-alrt") : emptyNodeLabelRange,
    "branch-length": displayTree ? collectNodeLabelRange(displayTree, "branch-length") : emptyNodeLabelRange,
    "node-id": displayTree ? collectNodeLabelRange(displayTree, "node-id") : emptyNodeLabelRange,
    "node-age": displayTree ? collectNodeLabelRange(displayTree, "node-age", nodeValueContext) : emptyNodeLabelRange
  }), [displayTree, nodeValueContext]);

  const selected = datasets.find((dataset) => dataset.id === selectedDataset) || null;

  const nodeLabelAutoRangeRef = useRef({
    source: defaultSettings.nodeLabelSource,
    min: defaultSettings.nodeLabelMin,
    max: defaultSettings.nodeLabelMax
  });

  // A draft is for rendering only. It must never enter file state, undo history or exports.
  const [datasetPreview, setDatasetPreview] = useState(null);
  const renderedDatasets = useMemo(() => {
    if (!datasetPreview) return datasets;
    if (!datasets.some((item) => item.id === datasetPreview.id)) return [...datasets, datasetPreview];
    return datasets.map((item) => item.id === datasetPreview.id ? datasetPreview : item);
  }, [datasetPreview, datasets]);

  const visualDatasets = useMemo(() => renderedDatasets.filter((dataset) => (
    dataset.enabled
      && !styleDatasetTypes.includes(dataset.type)
      && datasetShownInLayout(dataset, settings.layout)
  )), [renderedDatasets, settings.layout]);

  const { labelColor, labelSize } = settings;

  const stylingDatasets = styleDatasets || renderedDatasets;

  // Style rules and the node symbol / branch columns of leaf_label datasets, matched to this tree.
  const liveEffects = useMemo(
    () => liveRuleEffects({ datasets: stylingDatasets, tree, settings: { labelColor, labelSize }, draft: styleRulesDraft }),
    [stylingDatasets, labelColor, labelSize, styleRulesDraft, tree]
  );

  // The styles leaf_label, node, branch and colored_range datasets give this tree (never stored).
  const datasetStyles = useMemo(
    () => datasetEffects({ datasets: stylingDatasets, tree, settings: { labelColor, labelSize } }),
    [stylingDatasets, labelColor, labelSize, tree]
  );

  const manualDatasetIds = useMemo(() => manualStyleDatasetIds(stylingDatasets), [stylingDatasets]);

  // Every style comes from a dataset; the manual datasets (the node dialogs' edits) rank last.
  const effectiveLabelStyles = useMemo(
    () => orderStylesWithRules(datasetStyles.labelStyles, liveEffects.labelStyles, manualDatasetIds),
    [datasetStyles, liveEffects, manualDatasetIds]
  );

  const effectiveNodeStyles = useMemo(
    () => orderStylesWithRules(datasetStyles.nodeStyles, liveEffects.nodeStyles, manualDatasetIds),
    [datasetStyles, liveEffects, manualDatasetIds]
  );

  const effectiveBranchStyles = datasetStyles.branchStyles;

  const effectiveColoredRanges = datasetStyles.coloredRanges;

  // Clade names are the tree's internal node names; their look and their collapsed triangle's come
  // from node and branch datasets.
  const effectiveCladeAnnotations = useMemo(() => {
    const items = new Map((cladeAnnotations || []).map(({ nodeId, cladeKey, text }) => [nodeId, { nodeId, cladeKey, text }]));
    datasetStyles.cladeStyles.forEach((style) => {
      items.set(style.nodeId, { ...(items.get(style.nodeId) || { text: "" }), ...style });
    });
    return normalizeCladeAnnotations([...items.values()]);
  }, [cladeAnnotations, datasetStyles]);

  return {
    branchStats, displayTree, effectiveBranchStyles, effectiveCladeAnnotations, effectiveColoredRanges,
    effectiveLabelStyles, effectiveNodeStyles, nodeLabelAutoRangeRef, nodeLabelRange, nodeLabelRanges, selected, timeTree, tree, treeError, treeStats,
    treeSummaryById, visualDatasets, setDatasetPreview
  };
}
