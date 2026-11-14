import { buildTreeIndexes, collectLeaves } from "../../model/tree.js";
import { clampNumber } from "../../utils/numbers.js";
import { colorToHex } from "../../utils/color.js";
import {
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize,
  parseDatasetBoolean
} from "../../datasets/config.js";
import { normalizeColoredRanges } from "../../model/styles.js";
import { parseRangeScope } from "../../datasets/parse.js";
import { upsertScopedStyle } from "../../model/labelReplace.js";
import { nodeSymbolStyleFromRow } from "../../datasets/labelRules.js";

// Applying node and colored range datasets to the tree.
export function useNodeDatasets({ resolveNodeDatasetTargets, setColoredRanges, setNodeStyles, tree }) {
  function applyNodeDataset(rows, datasetId, commit = true, config = {}) {
    const symbolDefaults = config.node || {};
    const tipNodes = collectLeaves(tree);
    const indexes = buildTreeIndexes(tree);
    let matched = 0;
    let skipped = 0;
    const skippedRows = [];
    const affectedNodeIds = new Set();
    const styles = rows.flatMap((row) => {
      const targets = [...new Map(resolveNodeDatasetTargets(row, indexes, tipNodes).map((node) => [node.id, node])).values()];
      if (!targets.length) {
        skipped += 1;
        skippedRows.push(row);
        return [];
      }
      matched += 1;
      return targets.flatMap((node) => {
        const style = nodeSymbolStyleFromRow(row, node.id, datasetId, symbolDefaults);
        if (!style) return [];
        affectedNodeIds.add(node.id);
        return [style];
      });
    });
    if (commit) setNodeStyles((items) => styles.reduce((next, style) => upsertScopedStyle(next, style), items));
    return { matched, skipped, skippedRows, affectedNodes: affectedNodeIds.size, styles };
  }

  function applyColoredRangeDataset(rows, datasetId, commit = true, config = {}) {
    const tipNodes = collectLeaves(tree);
    const indexes = buildTreeIndexes(tree);
    const rangeDefaults = config.range || {};
    const labelDefaults = config.label || {};
    let matched = 0;
    let skipped = 0;
    const skippedRows = [];
    const ranges = rows.flatMap((row) => {
      const targets = [...new Map(resolveNodeDatasetTargets(row, indexes, tipNodes).map((node) => [node.id, node])).values()];
      if (!targets.length) {
        skipped += 1;
        skippedRows.push(row);
        return [];
      }
      matched += 1;
      return [{
        id: crypto.randomUUID(),
        label: row.label,
        color: colorToHex(row.color ?? rangeDefaults.color, "#d79a27"),
        fillOpacity: clampNumber(row.fillOpacity ?? rangeDefaults.fill_opacity, 0, 1, defaultColoredRangeFillOpacity),
        borderOpacity: clampNumber(row.borderOpacity ?? rangeDefaults.border_opacity, 0, 1, defaultColoredRangeBorderOpacity),
        borderWidth: clampNumber(row.borderWidth ?? rangeDefaults.border_width, 0, 100, defaultColoredRangeBorderWidth),
        showBorder: row.showBorder ?? parseDatasetBoolean(rangeDefaults.show_border, true),
        borderColor: (row.borderColor ?? rangeDefaults.border_color) ? colorToHex(row.borderColor ?? rangeDefaults.border_color, "#d79a27") : undefined,
        roundedCorner: row.roundedCorner ?? parseDatasetBoolean(rangeDefaults.rounded_corner, true),
        showLabel: row.showLabel ?? parseDatasetBoolean(labelDefaults.show_label, true),
        edgeAlignedLabel: row.edgeAlignedLabel ?? parseDatasetBoolean(labelDefaults.rotate_label, false),
        labelFontSize: clampNumber(row.labelFontSize ?? labelDefaults.label_font_size, 1, 200, defaultColoredRangeLabelFontSize),
        rangeScope: row.rangeScope ?? parseRangeScope(rangeDefaults.scope),
        nodeIds: targets.map((node) => node.id),
        sourceDatasetId: datasetId,
        sourceDatasetType: "COLORED_RANGE"
      }];
    });
    if (commit) setColoredRanges((items) => [...items, ...normalizeColoredRanges(ranges)]);
    return { matched, skipped, skippedRows, affectedRanges: ranges.length, ranges };
  }

  return { applyColoredRangeDataset, applyNodeDataset };
}
