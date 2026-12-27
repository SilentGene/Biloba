import { buildTreeIndexes, collectLeaves } from "../../model/tree.js";
import { resolveDatasetLeafTargets } from "../../datasets/matching.js";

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

  function coloredStripEntries(dataset) {
    const indexes = buildTreeIndexes(tree);
    const tipNodes = collectLeaves(tree);
    return (dataset.rows || [])
      .map((row) => ({
        row,
        leaves: [...new Map(resolveDatasetLeafTargets({ id: String(row.id || "").trim() }, indexes, tipNodes).map((leaf) => [leaf.id, leaf])).values()]
      }))
      .filter((entry) => entry.leaves.length);
  }

  return { coloredStripEntries, heatmapRowForLeaf, leafHeatmapRowMap };
}
