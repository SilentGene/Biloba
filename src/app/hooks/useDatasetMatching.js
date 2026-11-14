import { buildTreeIndexes, collectLeaves } from "../../model/tree.js";
import { leafLabelStyleFromRow } from "../../datasets/manual.js";
import { resolveDatasetLeafTargets, resolveDatasetNodeTargets } from "../../datasets/matching.js";
import { msaUnmatchedRows } from "../../datasets/msa.js";
import { upsertScopedStyle } from "../../model/labelReplace.js";

// Matching dataset rows to the tree, and applying leaf label datasets.
export function useDatasetMatching({ setLabelStyles, settings, tree }) {
  function summarizeDatasetMatches(dataset, appliedResult = null) {
    const rows = dataset.rows || [];
    if (appliedResult) {
      return {
        total: rows.length,
        matched: appliedResult.matched,
        unmatched: appliedResult.skipped,
        unmatchedRows: appliedResult.skippedRows || []
      };
    }
    if (!tree) {
      return { total: rows.length, matched: 0, unmatched: rows.length, unmatchedRows: rows };
    }

    const leaves = collectLeaves(tree);
    const indexes = buildTreeIndexes(tree);
    if (dataset.type === "MSA") {
      const unmatchedRows = msaUnmatchedRows(dataset, leaves);
      return { total: rows.length, matched: rows.length - unmatchedRows.length, unmatched: unmatchedRows.length, unmatchedRows };
    }
    const leafTokens = new Set(leaves.flatMap((leaf) => [leaf.id, leaf.name].filter(Boolean).map((value) => String(value).toLowerCase())));
    const unmatchedRows = rows.filter((row) => {
      if (dataset.type === "COLORED_STRIP") {
        return resolveLeafLabelDatasetTargets(row, indexes, leaves).length === 0;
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

  function resolveNodeDatasetTargets(row, indexes, tipNodes) {
    return resolveDatasetNodeTargets(row, indexes, tipNodes);
  }

  function resolveLeafLabelDatasetTargets(row, indexes, tipNodes) {
    return resolveDatasetLeafTargets(row, indexes, tipNodes);
  }

  function applyLeafLabelDataset(rows, datasetId, commit = true) {
    const tipNodes = collectLeaves(tree);
    const indexes = buildTreeIndexes(tree);
    let matched = 0;
    let skipped = 0;
    const skippedRows = [];
    const affectedTipIds = new Set();
    const styles = rows.flatMap((row) => {
      const targets = [...new Map(resolveLeafLabelDatasetTargets(row, indexes, tipNodes).map((leaf) => [leaf.id, leaf])).values()];
      if (!targets.length) {
        skipped += 1;
        skippedRows.push(row);
        return [];
      }
      matched += 1;
      return targets.flatMap((leaf) => {
        const style = leafLabelStyleFromRow(row, leaf.id, datasetId, settings);
        if (!style) return [];
        affectedTipIds.add(leaf.id);
        return [style];
      });
    });
    if (commit) setLabelStyles((items) => styles.reduce((next, style) => upsertScopedStyle(next, style), items));
    return { matched, skipped, skippedRows, affectedTips: affectedTipIds.size, styles };
  }

  return { applyLeafLabelDataset, resolveNodeDatasetTargets, summarizeDatasetMatches };
}
