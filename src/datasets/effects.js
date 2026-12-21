// The styles leaf_label, node, branch and colored_range datasets give one tree. They are worked out from the
// datasets' rows whenever the tree or the datasets change and are never stored with a tree, so a
// dataset styles every tree of its file, follows rerooting and pruning, and a project file holds
// it only once (as its [[dataset.<type>]] table). The style rules datasets are matched the same
// way, but in labelRules.js (liveRuleEffects), because they rank above the other datasets.

import { buildTreeIndexes, collectLeaves } from "../model/tree.js";
import { normalizeColoredRanges } from "../model/styles.js";
import { clampNumber } from "../utils/numbers.js";
import { colorToHex } from "../utils/color.js";
import {
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize,
  parseDatasetBoolean
} from "./config.js";
import { parseRangeScope } from "./parse.js";
import { resolveDatasetLeafTargets, resolveDatasetNodeTargets } from "./matching.js";
import { leafLabelStyleFromRow } from "./manual.js";
import { isStyleRulesDataset, nodeSymbolStyleFromRow } from "./labelRules.js";

/** Dataset types whose rows become label styles, node symbols, branch styles or colored ranges. */
export const styleDatasetTypes = ["LEAF_LABEL", "NODE", "BRANCH", "COLORED_RANGE"];

/** Whether the dataset's rows are matched to the tree as styles here (not the style rules). */
export function isStyleDataset(dataset) {
  return styleDatasetTypes.includes(dataset?.type) && !isStyleRulesDataset(dataset);
}

/**
 * The colored range one colored_range row gives (one range over all nodes the row names).
 * `config` is the dataset's config (range / label sections give the defaults).
 */
export function coloredRangeFromRow(row, nodeIds, datasetId, config = {}) {
  const rangeDefaults = config.range || {};
  const labelDefaults = config.label || {};
  return {
    label: row.label,
    color: colorToHex(row.color ?? rangeDefaults.color, "#d79a27"),
    fillOpacity: clampNumber(row.fillOpacity ?? rangeDefaults.fill_opacity, 0, 1, defaultColoredRangeFillOpacity),
    borderOpacity: clampNumber(row.borderOpacity ?? rangeDefaults.border_opacity, 0, 1, defaultColoredRangeBorderOpacity),
    borderWidth: clampNumber(row.borderWidth ?? rangeDefaults.border_width, 0, 100, defaultColoredRangeBorderWidth),
    showBorder: row.showBorder ?? parseDatasetBoolean(rangeDefaults.show_border, true),
    borderColor: (row.borderColor ?? rangeDefaults.border_color) ? colorToHex(row.borderColor ?? rangeDefaults.border_color, "#d79a27") : undefined,
    roundedCorner: row.roundedCorner ?? parseDatasetBoolean(rangeDefaults.rounded_corner, true),
    gradient: row.gradient ?? parseDatasetBoolean(rangeDefaults.gradient, false),
    showLabel: row.showLabel ?? parseDatasetBoolean(labelDefaults.show_label, true),
    edgeAlignedLabel: row.edgeAlignedLabel ?? parseDatasetBoolean(labelDefaults.rotate_label, false),
    labelFontSize: clampNumber(row.labelFontSize ?? labelDefaults.label_font_size, 1, 200, defaultColoredRangeLabelFontSize),
    labelOffsetX: clampNumber(row.labelOffsetX ?? labelDefaults.label_offset_x, -10000, 10000, 0),
    labelOffsetY: clampNumber(row.labelOffsetY ?? labelDefaults.label_offset_y, -10000, 10000, 0),
    rangeScope: row.rangeScope ?? parseRangeScope(rangeDefaults.scope),
    nodeIds,
    sourceDatasetId: datasetId,
    sourceDatasetType: "COLORED_RANGE"
  };
}

function uniqueNodes(nodes) {
  return [...new Map(nodes.map((node) => [node.id, node])).values()];
}

// The nodes a row names: tips for leaf_label rows (a clade names its tips), else the nodes.
function rowTargets(dataset, row, indexes, leaves) {
  return uniqueNodes(dataset.type === "LEAF_LABEL"
    ? resolveDatasetLeafTargets(row, indexes, leaves)
    : resolveDatasetNodeTargets(row, indexes, leaves));
}

const noEffects = Object.freeze({ labelStyles: [], nodeStyles: [], branchStyles: [], coloredRanges: [], cladeStyles: [] });

const present = (value) => value !== undefined && value !== null && value !== "";

/**
 * The branch style a branch row gives one node (null when the row sets no color, line style or
 * width). `defaults` are the dataset's settings (config.branch), used where the row's cell is empty.
 */
export function branchStyleFromRow(row, nodeId, datasetId, defaults = {}) {
  const color = row.color ?? (present(defaults.color) ? defaults.color : undefined);
  const lineStyle = row.lineStyle ?? (present(defaults.line_style) ? String(defaults.line_style).toLowerCase() : undefined);
  const width = row.width ?? (Number(defaults.width) > 0 ? Number(defaults.width) : undefined);
  if (color === undefined && lineStyle === undefined && width === undefined) return null;
  const defaultScope = present(defaults.scope) && String(defaults.scope).toLowerCase() === "clade" ? "clade" : "node";
  return {
    nodeId,
    scope: row.scope || defaultScope,
    ...(color !== undefined ? { color: colorToHex(color, "#000000") } : {}),
    ...(lineStyle !== undefined ? { lineStyle } : {}),
    ...(width !== undefined ? { widthFactor: width } : {}),
    sourceDatasetId: datasetId,
    sourceDatasetType: "BRANCH"
  };
}

// The look of a node's name (node rows' label_* columns) and of its collapsed triangle (branch
// rows' triangle_* columns), as the fields of a clade annotation.
function cladeStyleFromRow(type, row) {
  const style = {};
  if (type === "NODE") {
    if (row.labelFontSize !== undefined) style.fontSize = row.labelFontSize;
    if (row.labelColor !== undefined) style.color = colorToHex(row.labelColor, "#333333");
    if (row.labelFontStyle !== undefined) {
      style.bold = row.labelFontStyle === "Bold" || row.labelFontStyle === "Bold-Italic";
      style.italic = row.labelFontStyle === "Italic" || row.labelFontStyle === "Bold-Italic";
    }
    if (row.labelOffsetX !== undefined) style.offsetX = row.labelOffsetX;
    if (row.labelOffsetY !== undefined) style.offsetY = row.labelOffsetY;
  } else if (type === "BRANCH") {
    if (row.triangleFill !== undefined) style.triangleFillColor = colorToHex(row.triangleFill, "#737373");
    if (row.triangleBorderColor !== undefined) style.triangleBorderColor = colorToHex(row.triangleBorderColor, "#000000");
    if (row.triangleBorderWidth !== undefined) style.triangleBorderWidth = row.triangleBorderWidth;
  }
  return Object.keys(style).length ? style : null;
}

/**
 * The styles the switched-on leaf_label, node, branch and colored_range datasets give this tree,
 * in list and row order. Within one dataset a later row replaces an earlier row's style of the same node.
 * Ids are stable for the same rows (dataset id, row index, node id); colored ranges also carry
 * sourceRowIndex, the row they come from. cladeStyles are the looks of clade names and collapsed
 * triangles ({ nodeId, ...fields of a clade annotation }), one per node, later rows winning.
 * @param {{ datasets: any[], tree: any, settings?: { labelColor?: string, labelSize?: number } }} input
 * @returns {{ labelStyles: any[], nodeStyles: any[], branchStyles: any[], coloredRanges: any[], cladeStyles: any[] }}
 */
export function datasetEffects({ datasets, tree, settings = {} }) {
  if (!tree) return noEffects;
  const sources = (datasets || []).filter((dataset) => dataset.enabled && isStyleDataset(dataset) && dataset.rows?.length);
  if (!sources.length) return noEffects;
  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  const labelStyles = [];
  const nodeStyles = [];
  const branchStyles = [];
  const coloredRanges = [];
  const cladeStyles = new Map();
  sources.forEach((dataset) => {
    // Keyed by node, scope and kind, so a later row replaces an earlier one (as upsertScopedStyle).
    const styles = new Map();
    dataset.rows.forEach((row, rowIndex) => {
      const targets = rowTargets(dataset, row, indexes, leaves);
      if (!targets.length) return;
      if (dataset.type === "COLORED_RANGE") {
        const [range] = normalizeColoredRanges([{
          ...coloredRangeFromRow(row, targets.map((node) => node.id), dataset.id, dataset.config),
          id: `${dataset.id}:${rowIndex}`
        }]);
        if (range) coloredRanges.push({ ...range, sourceRowIndex: rowIndex });
        return;
      }
      const cladeStyle = cladeStyleFromRow(dataset.type, row);
      targets.forEach((node) => {
        if (cladeStyle) cladeStyles.set(node.id, { ...cladeStyles.get(node.id), ...cladeStyle, nodeId: node.id });
        const style = dataset.type === "LEAF_LABEL"
          ? leafLabelStyleFromRow(row, node.id, dataset.id, settings)
          : dataset.type === "BRANCH"
            ? branchStyleFromRow(row, node.id, dataset.id, dataset.config?.branch || {})
            : nodeSymbolStyleFromRow(row, node.id, dataset.id, dataset.config?.node || {});
        if (!style) return;
        const key = `${style.nodeId}\u0000${style.scope}\u0000${style.kind || ""}`;
        styles.delete(key);
        styles.set(key, { ...style, id: `${dataset.id}:${rowIndex}:${node.id}` });
      });
    });
    ({ LEAF_LABEL: labelStyles, NODE: nodeStyles, BRANCH: branchStyles })[dataset.type]?.push(...styles.values());
  });
  return { labelStyles, nodeStyles, branchStyles, coloredRanges, cladeStyles: [...cladeStyles.values()] };
}

/**
 * How many of a dataset's rows name something in the tree.
 * @returns {{ total: number, matched: number, unmatched: number, unmatchedRows: any[] }}
 */
export function datasetMatchSummary(dataset, tree) {
  const rows = dataset.rows || [];
  if (!tree) return { total: rows.length, matched: 0, unmatched: rows.length, unmatchedRows: rows };
  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  const unmatchedRows = rows.filter((row) => !rowTargets(dataset, row, indexes, leaves).length);
  return { total: rows.length, matched: rows.length - unmatchedRows.length, unmatched: unmatchedRows.length, unmatchedRows };
}

const nodeIdPattern = /^n-\d+$/;
const rowIdFields = ["id", "tipNode"];

/**
 * The datasets with rows that name nodes by node id ("n-12") changed to the matching ids of a
 * rebuilt tree (rerooting, pruning). Rows whose node is gone are removed. Rows naming nodes by tips
 * are left alone: they are matched to the new tree as they are.
 * @param {any[]} datasets
 * @param {(id: string) => string | null} match Old node id → new node id (null when gone).
 * @param {Set<string>} oldNodeIds The ids of the tree before the change.
 * @returns {{ datasets: any[], changes: { name: string, changed: number, removed: number }[] }}
 *   changes lists the datasets that change (none: the same datasets array).
 */
export function remapDatasetNodeIds(datasets, match, oldNodeIds) {
  const changes = [];
  const next = datasets.map((dataset) => {
    if (dataset.type === "MSA" || !Array.isArray(dataset.rows)) return dataset;
    let changed = 0;
    let removed = 0;
    const rows = dataset.rows.flatMap((row) => {
      const fields = rowIdFields.filter((field) => nodeIdPattern.test(String(row[field] ?? "")) && oldNodeIds.has(String(row[field])));
      if (!fields.length) return [row];
      const mapped = { ...row };
      for (const field of fields) {
        const id = match(String(row[field]));
        if (!id) {
          removed += 1;
          return [];
        }
        mapped[field] = id;
      }
      if (fields.some((field) => mapped[field] !== row[field])) changed += 1;
      return [mapped];
    });
    if (!changed && !removed) return dataset;
    changes.push({ name: dataset.name, changed, removed });
    return { ...dataset, rows, items: rows.length, sourceContent: null };
  });
  return { datasets: changes.length ? next : datasets, changes };
}
