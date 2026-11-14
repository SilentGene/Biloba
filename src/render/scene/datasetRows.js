import { buildTreeIndexes, collectLeaves, lcaForTips } from "../../model/tree.js";
import { resolveDatasetLabelPattern } from "../../datasets/matching.js";

// Which dataset rows belong to which leaves.
export function createDatasetRowLookup({ tree }) {
  function leafHeatmapRowMap(dataset) {
    const byId = new Map((dataset.rows || []).map((row) => [String(row.id), row]));
    const byLower = new Map((dataset.rows || []).map((row) => [String(row.id).toLowerCase(), row]));
    return { byId, byLower };
  }

  function heatmapRowForLeaf(leaf, rowMap) {
    return rowMap.byId.get(leaf.id)
      || (leaf.name ? rowMap.byId.get(leaf.name) : null)
      || rowMap.byLower.get(leaf.id.toLowerCase())
      || (leaf.name ? rowMap.byLower.get(leaf.name.toLowerCase()) : null)
      || null;
  }

  function coloredStripTargetsForRow(row, indexes, tipNodes) {
    const token = String(row.id || "").trim();
    if (!token) return [];
    const node = indexes.nodeById.get(token);
    if (node) return node.children.length ? collectLeaves(node) : [node];
    const labelPatternTargets = resolveDatasetLabelPattern(token, tipNodes);
    if (labelPatternTargets !== null) return labelPatternTargets;
    if (token.includes("|")) {
      const parts = token.split("|").map((value) => value.trim());
      if (parts.length !== 2) return [];
      const [left, right] = parts;
      if (!left || !right) return [];
      const leftLeaf = indexes.tipLookup.get(left);
      const rightLeaf = indexes.tipLookup.get(right);
      if (!leftLeaf || !rightLeaf) return [];
      const lca = lcaForTips(leftLeaf, rightLeaf, indexes.parentById);
      return lca ? collectLeaves(lca) : [];
    }
    const leaf = indexes.tipLookup.get(token);
    return leaf ? [leaf] : [];
  }

  function coloredStripEntries(dataset) {
    const indexes = buildTreeIndexes(tree);
    const tipNodes = collectLeaves(tree);
    return (dataset.rows || [])
      .map((row) => ({
        row,
        leaves: [...new Map(coloredStripTargetsForRow(row, indexes, tipNodes).map((leaf) => [leaf.id, leaf])).values()]
      }))
      .filter((entry) => entry.leaves.length);
  }

  return { coloredStripEntries, heatmapRowForLeaf, leafHeatmapRowMap };
}
