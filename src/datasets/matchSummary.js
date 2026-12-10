import { buildTreeIndexes, collectLeaves } from "../model/tree.js";
import { resolveDatasetLeafTargets } from "./matching.js";
import { msaUnmatchedRows } from "./msa.js";
import { datasetMatchSummary, styleDatasetTypes } from "./effects.js";

/**
 * How many of a dataset's rows match the tree (any dataset type).
 * @param {any} dataset
 * @param {any} tree The parsed tree (null when none is open).
 * @returns {{ total: number, matched: number, unmatched: number, unmatchedRows: any[] }}
 */
export function summarizeDatasetMatches(dataset, tree) {
  const rows = dataset.rows || [];
  if (!tree) {
    return { total: rows.length, matched: 0, unmatched: rows.length, unmatchedRows: rows };
  }
  if (styleDatasetTypes.includes(dataset.type)) return datasetMatchSummary(dataset, tree);

  // A timescale's rows name intervals of the time axis, not nodes.
  if (dataset.type === "TIMESCALE") return { total: rows.length, matched: rows.length, unmatched: 0, unmatchedRows: [] };

  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  if (dataset.type === "MSA") {
    const unmatchedRows = msaUnmatchedRows(dataset, leaves);
    return { total: rows.length, matched: rows.length - unmatchedRows.length, unmatched: unmatchedRows.length, unmatchedRows };
  }
  const leafTokens = new Set(leaves.flatMap((leaf) => [leaf.id, leaf.name].filter(Boolean).map((value) => String(value).toLowerCase())));
  const unmatchedRows = rows.filter((row) => {
    if (dataset.type === "COLORED_STRIP") {
      return resolveDatasetLeafTargets(row, indexes, leaves).length === 0;
    }
    return !leafTokens.has(String(row.id || "").toLowerCase());
  });
  return {
    total: rows.length,
    matched: rows.length - unmatchedRows.length,
    unmatched: unmatchedRows.length,
    unmatchedRows
  };
}
