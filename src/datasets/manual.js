import { clampNumber, coerceNumber } from "../utils/numbers.js";
import { colorToHex } from "../utils/color.js";
import {
  coloredStripStartPosition,
  coloredStripStyle,
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize,
  defaultColoredStripColor,
  defaultColoredStripWidth
} from "./config.js";
import { datasetTypeColor } from "./parse.js";
import { buildTreeIndexes, collectLeaves, isNumericNodeLabel } from "../model/tree.js";
import { mergeDefinedStyleEntries } from "../model/styles.js";
import { looksLikeLabelPattern, resolveDatasetLeafTargets } from "./matching.js";
import { createNodeRefs } from "../io/nodeRefs.js";

export const manualColoredRangeDatasetName = "Manual colored ranges";

export const manualColoredStripDatasetName = "Manual colored strips";

export function defaultColoredRangeLabel(node) {
  if (!node) return "";
  return isNumericNodeLabel(node.name) ? node.id : node.name || node.id;
}

export function coloredRangeFromDraft(node, draft = {}, id = crypto.randomUUID()) {
  if (!node) return null;
  const label = String(draft.label || "").trim() || defaultColoredRangeLabel(node);
  const color = colorToHex(draft.color, "#d79a27");
  const fillOpacity = clampNumber(draft.fillOpacity, 0, 1, defaultColoredRangeFillOpacity);
  const borderOpacity = clampNumber(draft.borderOpacity, 0, 1, defaultColoredRangeBorderOpacity);
  const borderWidth = clampNumber(draft.borderWidth, 0, 100, defaultColoredRangeBorderWidth);
  const showBorder = draft.showBorder !== false;
  const borderColor = draft.borderColor ? colorToHex(draft.borderColor, color) : undefined;
  const roundedCorner = draft.roundedCorner !== false;
  // Left empty unless switched on, so the dataset's gradient setting applies.
  const gradient = draft.gradient === true || undefined;
  const showLabel = draft.showLabel !== false;
  const edgeAlignedLabel = draft.edgeAlignedLabel === true;
  const labelFontSize = clampNumber(draft.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize);
  const rangeScope = ["label", "clade", "full"].includes(draft.rangeScope) ? draft.rangeScope : "clade";
  return { id, label, color, fillOpacity, borderOpacity, borderWidth, showBorder, borderColor, roundedCorner, gradient, showLabel, edgeAlignedLabel, labelFontSize, rangeScope, nodeIds: [node.id] };
}

// targetId: the dataset id naming the range's node (cladeRowTargetId), else its node id.
export function coloredRangeDatasetRow(range, targetId = range?.nodeIds?.[0]) {
  if (!range || !targetId) return null;
  return {
    id: targetId,
    label: range.label,
    color: range.color,
    fillOpacity: range.fillOpacity,
    borderOpacity: range.borderOpacity,
    borderWidth: range.borderWidth,
    showBorder: range.showBorder,
    borderColor: range.borderColor,
    roundedCorner: range.roundedCorner,
    gradient: range.gradient,
    showLabel: range.showLabel,
    edgeAlignedLabel: range.edgeAlignedLabel,
    labelFontSize: range.labelFontSize,
    labelOffsetX: range.labelOffsetX,
    labelOffsetY: range.labelOffsetY,
    rangeScope: range.rangeScope
  };
}

export function manualColoredRangeDatasetFromRange(range, id = crypto.randomUUID(), targetId = undefined) {
  const row = coloredRangeDatasetRow(range, targetId);
  if (!row) return null;
  return {
    id,
    name: manualColoredRangeDatasetName,
    type: "COLORED_RANGE",
    color: row.color || datasetTypeColor("COLORED_RANGE"),
    enabled: true,
    manualColoredRanges: true,
    items: 1,
    rows: [row],
    config: {
      general: {
        name: manualColoredRangeDatasetName
      }
    }
  };
}

export function isManualColoredRangeDataset(dataset) {
  return dataset?.type === "COLORED_RANGE" && (
    dataset.manualColoredRanges === true ||
    dataset.name === manualColoredRangeDatasetName
  );
}

export function appendManualColoredRangeDataset(dataset, range, targetId = undefined) {
  const next = manualColoredRangeDatasetFromRange(range, dataset?.id, targetId);
  if (!next) return null;
  const rows = [...(dataset?.rows || []), ...next.rows];
  return {
    ...dataset,
    ...next,
    sourceContent: null,
    enabled: dataset?.enabled !== false,
    rows,
    items: rows.length
  };
}

/**
 * A colored_range dataset with one more row: a copy of row `rowIndex` naming another node, placed
 * after it ("Add to colored range" on the canvas). Null when the row is missing or already names it.
 */
export function withColoredRangeRowForNode(dataset, rowIndex, targetId) {
  const row = dataset?.rows?.[rowIndex];
  if (!row || !targetId) return null;
  if (dataset.rows.some((item) => item.label === row.label && String(item.id) === String(targetId))) return null;
  const rows = [...dataset.rows.slice(0, rowIndex + 1), { ...row, id: targetId }, ...dataset.rows.slice(rowIndex + 1)];
  return { ...dataset, sourceContent: null, rows, items: rows.length };
}

export function coloredStripConfigFromDraft(draft = {}) {
  const stripStyle = coloredStripStyle({ strip_style: draft.stripStyle }, {});
  return {
    general: {
      name: manualColoredStripDatasetName,
      margin_left: coerceNumber(draft.marginLeft, 1),
      strip_style: stripStyle,
      start_position: coloredStripStartPosition({ start_position: draft.startPosition })
    },
    label: {
      show_labels: draft.showLabels !== false,
      label_font_size: Math.max(1, coerceNumber(draft.labelFontSize, 10)),
      label_color: colorToHex(draft.labelColor, "#000000"),
      label_color_auto: draft.labelColorAuto === true,
      label_position: draft.labelPosition === "inside" ? "inside" : "outside",
      label_rotation: coerceNumber(draft.labelRotation, 90),
      label_offset_x: coerceNumber(draft.labelOffsetX, 0),
      label_offset_y: coerceNumber(draft.labelOffsetY, 0)
    },
    strip: {
      strip_width: Math.max(1, coerceNumber(draft.stripWidth ?? draft.boxWidth, defaultColoredStripWidth)),
      box_border_width: Math.max(0, coerceNumber(draft.boxBorderWidth, 1)),
      box_border_color: colorToHex(draft.boxBorderColor, "#000000"),
      line_width: Math.max(1, coerceNumber(draft.lineWidth, 2))
    }
  };
}

export function coloredStripRowFromDraft(node, draft = {}) {
  if (!node) return null;
  const color = colorToHex(draft.color, defaultColoredStripColor);
  return {
    id: node.id,
    label: String(draft.label || "").trim() || defaultColoredRangeLabel(node),
    color,
    config: coloredStripConfigFromDraft(draft)
  };
}

export function coloredStripDatasetFromDraft(node, draft = {}, id = crypto.randomUUID()) {
  const row = coloredStripRowFromDraft(node, draft);
  if (!row) return null;
  return {
    id,
    name: manualColoredStripDatasetName,
    type: "COLORED_STRIP",
    color: row.color,
    enabled: true,
    manualColoredStrips: true,
    items: 1,
    rows: [row],
    config: row.config
  };
}

export function isManualColoredStripDataset(dataset) {
  return dataset?.type === "COLORED_STRIP" && (
    dataset.manualColoredStrips === true ||
    dataset.name === manualColoredStripDatasetName
  );
}

export function appendManualColoredStripDataset(dataset, node, draft = {}) {
  const next = coloredStripDatasetFromDraft(node, draft, dataset?.id);
  if (!next) return null;
  const rows = [...(dataset?.rows || []), ...next.rows];
  if (!dataset) return next;
  return {
    ...dataset,
    sourceContent: null,
    enabled: dataset?.enabled !== false,
    rows,
    items: rows.length
  };
}

export const manualLeafLabelDatasetName = "Manual leaf labels";

export function isManualLeafLabelDataset(dataset) {
  return dataset?.type === "LEAF_LABEL" && (
    dataset.manualLeafLabels === true ||
    dataset.name === manualLeafLabelDatasetName
  );
}

function roundedFontSize(value) {
  return Math.round(value * 100) / 100;
}

// The tip's name when a dataset id can name it unambiguously, else its node id.
export function leafRowTargetId(node) {
  const name = String(node?.name || "");
  if (!name || /[|\t\r\n]/.test(name) || looksLikeLabelPattern(name) || /^n-\d+$/.test(name)) return node?.id;
  return name;
}

// The "Leaf Label" dialog's starting values for one tip: its current label style
// (the tip's own styles, later ones winning, as on the canvas), else the defaults.
export function leafLabelDraftForTip(node, labelStyles = [], settings = {}) {
  const style = mergeDefinedStyleEntries(labelStyles.filter((item) => (
    item.nodeId === node.id && item.scope === "node" && (item.kind || "tip") === "tip"
  )));
  const labelSize = Math.max(coerceNumber(settings.labelSize, 12), 1);
  const sizeFactor = style?.sizeFactor ?? (style?.size !== undefined ? style.size / labelSize : 1);
  return {
    color: style?.color || settings.labelColor || "#000000",
    // A styled tip without a background keeps having none.
    // No background unless the tip has one.
    background: style?.background || "",
    text: style?.hasTextOverride ? String(style.text ?? "") : node.name || "",
    bold: style?.bold === true,
    italic: style?.italic === true,
    sizeFactor: Math.round(coerceNumber(sizeFactor, 1) * 100) / 100 || 1
  };
}

// The leaf_label dataset row for the "Leaf Label" style dialog of one tip.
// font_size is written only when the size factor is not 1, so an unscaled label
// keeps following the global label size.
// cladeTarget: the dataset id naming a whole clade ("first tip|last tip"), for the "Leaf labels"
// dialog of an internal node; the row then styles every tip below it.
export function leafLabelRowFromDraft(node, draft = {}, settings = {}, cladeTarget = undefined) {
  if (!node) return null;
  const labelColor = settings.labelColor || "#000000";
  const labelSize = Math.max(coerceNumber(settings.labelSize, 12), 1);
  const sizeFactor = coerceNumber(draft.sizeFactor, 1);
  const bold = Boolean(draft.bold);
  const italic = Boolean(draft.italic);
  const text = typeof draft.text === "string" ? draft.text : "";
  const hasNewLabel = text.trim() !== "" && (cladeTarget !== undefined || text !== (node.name || ""));
  const target = cladeTarget ?? leafRowTargetId(node);
  return {
    id: target,
    tipNode: target,
    fontSize: sizeFactor > 0 && sizeFactor !== 1 ? roundedFontSize(labelSize * sizeFactor) : undefined,
    fontStyle: bold ? (italic ? "Bold-Italic" : "Bold") : italic ? "Italic" : "Normal",
    fontColor: colorToHex(draft.color, labelColor),
    backgroundColor: draft.background ? colorToHex(draft.background, "#fff5d6") : undefined,
    newLabel: hasNewLabel ? text : "",
    hasNewLabel
  };
}

// The label style a leaf_label dataset row gives one tip (null when the row sets nothing).
export function leafLabelStyleFromRow(row, nodeId, datasetId, settings = {}) {
  const style = {
    nodeId,
    scope: "node",
    kind: "tip",
    sourceDatasetId: datasetId,
    sourceDatasetType: "LEAF_LABEL"
  };
  let hasEffect = false;
  if (row.fontColor !== undefined) {
    style.color = colorToHex(row.fontColor, settings.labelColor);
    hasEffect = true;
  }
  if (row.backgroundColor !== undefined) {
    style.background = colorToHex(row.backgroundColor, "");
    hasEffect = true;
  }
  if (row.hasNewLabel) {
    style.text = row.newLabel;
    style.hasTextOverride = true;
    hasEffect = true;
  }
  if (row.fontStyle !== undefined) {
    style.bold = row.fontStyle === "Bold" || row.fontStyle === "Bold-Italic";
    style.italic = row.fontStyle === "Italic" || row.fontStyle === "Bold-Italic";
    hasEffect = true;
  }
  if (row.fontSize !== undefined) {
    style.size = row.fontSize;
    style.sizeFactor = row.fontSize / Math.max(settings.labelSize, 1);
    hasEffect = true;
  }
  return hasEffect ? style : null;
}

function rowTarget(row) {
  return String(row?.id ?? row?.tipNode ?? "");
}

function sameLeafRowTarget(row, node) {
  const target = rowTarget(row);
  return target !== "" && (target === node.id || (node.name && target === node.name));
}

// Whether a leaf_label row changes anything about the tips it names.
export function leafLabelRowHasEffect(row) {
  return Boolean(row) && (
    row.hasNewLabel === true || row.fontColor !== undefined || row.backgroundColor !== undefined
    || row.fontSize !== undefined || row.fontStyle !== undefined
  );
}

// The row for "Edit leaf text" / Replace: the tip's existing manual row (kept as it is) with its
// new label set. Text that is empty or equals the tip's name removes the label change; null when
// nothing is left in the row.
export function leafLabelTextRow(node, existingRow, text) {
  const id = leafRowTargetId(node);
  const hasNewLabel = typeof text === "string" && text.trim() !== "" && text !== (node.name || "");
  const row = { ...(existingRow || {}), id, tipNode: id, newLabel: hasNewLabel ? text : "", hasNewLabel };
  return leafLabelRowHasEffect(row) ? row : null;
}

/** The manual dataset's row naming this tip. */
export function manualLeafLabelRowForTip(dataset, node) {
  return (dataset?.rows || []).find((row) => sameLeafRowTarget(row, node)) || null;
}

/** The dataset id that names a clade: "first tip|last tip" (or its node id). */
export function cladeRowTargetId(tree, node) {
  return createNodeRefs(tree).toDatasetToken(node.id);
}

/**
 * The label styles leaf_label rows give a tree, tip by tip (later rows after earlier ones).
 * @param {any[]} rows
 * @param {string} datasetId
 * @param {any} tree The parsed tree the rows are matched to.
 */
export function leafLabelStylesFromRows(rows, datasetId, tree, settings = {}) {
  if (!tree || !rows.length) return [];
  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  const styles = [];
  rows.forEach((row) => {
    const targets = new Map(resolveDatasetLeafTargets(row, indexes, leaves).map((leaf) => [leaf.id, leaf]));
    targets.forEach((leaf) => {
      const style = leafLabelStyleFromRow(row, leaf.id, datasetId, settings);
      if (style) styles.push(style);
    });
  });
  return styles;
}

// Applies row edits ({ node, row } - row null removes the tip's row) to the manual leaf label
// dataset (created when missing). Rows of the same tip (or clade) are replaced; drops
// sourceContent so the dataset's TOML is rebuilt from its rows.
export function applyManualLeafLabelEdits(dataset, edits, id = crypto.randomUUID()) {
  let rows = [...(dataset?.rows || [])];
  edits.forEach(({ node, row }) => {
    const isLeaf = !node?.children?.length;
    const target = row ? rowTarget(row) : "";
    rows = rows.filter((item) => !(
      (target !== "" && rowTarget(item) === target) || (isLeaf && node && sameLeafRowTarget(item, node))
    ));
    if (row) rows.push(row);
  });
  if (!dataset) {
    if (!rows.length) return null;
    return {
      id,
      name: manualLeafLabelDatasetName,
      type: "LEAF_LABEL",
      color: datasetTypeColor("LEAF_LABEL"),
      enabled: true,
      manualLeafLabels: true,
      items: rows.length,
      rows,
      config: { general: { name: manualLeafLabelDatasetName } }
    };
  }
  return {
    ...dataset,
    sourceContent: null,
    // A new edit should be visible, so a switched-off dataset is switched back on.
    enabled: true,
    rows,
    items: rows.length
  };
}

// Adds the row for one tip to the manual leaf label dataset (created when missing),
// replacing an earlier row for the same tip.
export function upsertManualLeafLabelDataset(dataset, node, row, id = crypto.randomUUID()) {
  if (!node || !row) return null;
  return applyManualLeafLabelEdits(dataset, [{ node, row }], id);
}

/**
 * The editor state with row edits applied to the manual leaf label dataset. Its label styles are
 * not stored: they are matched from the rows as the tree is shown (datasets/effects.js).
 * @param {any} present The editor snapshot (its datasets).
 * @param {{ node: any, row: any }[]} edits
 * @param {{ datasetId?: any }} [options] datasetId: the id for the dataset when it has to be created.
 */
export function withManualLeafLabelEdits(present, edits, { datasetId = undefined } = {}) {
  const current = present.datasets.find(isManualLeafLabelDataset);
  const dataset = applyManualLeafLabelEdits(current, edits, datasetId);
  if (!dataset) return present;
  const datasets = current ? present.datasets.map((item) => (item.id === current.id ? dataset : item)) : [...present.datasets, dataset];
  return { ...present, datasets };
}

export const manualNodeSymbolDatasetName = "Manual node symbols";

export const manualBranchStyleDatasetName = "Manual branch styles";

// The manual datasets the node dialogs write rows to, by kind.
const manualRowDatasets = {
  node: { type: "NODE", name: manualNodeSymbolDatasetName, flag: "manualNodeSymbols" },
  branch: { type: "BRANCH", name: manualBranchStyleDatasetName, flag: "manualBranchStyles" }
};

const manualRowEffectKeys = {
  node: ["size", "shape", "fillColor", "borderColor", "borderWidth", "labelFontSize", "labelColor", "labelFontStyle", "labelOffsetX", "labelOffsetY"],
  branch: ["color", "lineStyle", "width", "triangleFill", "triangleBorderColor", "triangleBorderWidth"]
};

export function isManualNodeSymbolDataset(dataset) {
  return dataset?.type === "NODE" && (dataset.manualNodeSymbols === true || dataset.name === manualNodeSymbolDatasetName);
}

export function isManualBranchStyleDataset(dataset) {
  return dataset?.type === "BRANCH" && (dataset.manualBranchStyles === true || dataset.name === manualBranchStyleDatasetName);
}

/**
 * The datasets with one row of the "Manual node symbols" (kind "node") or "Manual branch styles"
 * (kind "branch") dataset changed, the dataset created when missing. The row naming `target` with
 * this scope gets the values of `patch` (undefined removes a value); a row left with nothing
 * set is removed. Returns the same array when nothing changes.
 * @param {any[]} datasets
 * @param {"node" | "branch"} kind
 * @param {string} target The row id (a tip name, "first tip|last tip", ...).
 * @param {"node" | "clade"} scope
 * @param {Record<string, any>} patch
 * @param {string} [id] The id for the dataset when it has to be created.
 */
export function withManualStyleRow(datasets, kind, target, scope, patch, id = crypto.randomUUID()) {
  const spec = manualRowDatasets[kind];
  const isManual = kind === "node" ? isManualNodeSymbolDataset : isManualBranchStyleDataset;
  const current = datasets.find(isManual);
  const rows = [...(current?.rows || [])];
  const index = rows.findIndex((row) => String(row.id) === String(target) && (row.scope || "node") === scope);
  const merged = { ...(index >= 0 ? rows[index] : { id: target }), ...patch, scope };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  const keep = manualRowEffectKeys[kind].some((key) => merged[key] !== undefined);
  if (index >= 0) {
    if (keep) rows[index] = merged;
    else rows.splice(index, 1);
  } else if (keep) {
    rows.push(merged);
  } else {
    return datasets;
  }
  if (!current) {
    return [...datasets, {
      id, name: spec.name, type: spec.type, color: datasetTypeColor(spec.type), enabled: true, [spec.flag]: true,
      items: rows.length, rows, config: { general: { name: spec.name } }
    }];
  }
  // A new edit should be visible, so a switched-off dataset is switched back on.
  const dataset = { ...current, sourceContent: null, enabled: true, rows, items: rows.length };
  return datasets.map((item) => (item === current ? dataset : item));
}
