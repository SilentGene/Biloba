// Style rules: "every tip whose name contains Ref: bold, red, star symbol", edited in the Style
// rules window. A rule's label styles are kept as a row of a leaf_label dataset (Label style rules)
// and its symbol as a row of a node dataset (Symbol style rules); both rows have the rule's tip
// name pattern as id. Like the other datasets (effects.js) they are matched whenever the tree or
// the rules change and never stored, but they rank above other datasets (orderStylesWithRules).

import { buildTreeIndexes, collectLeaves } from "../model/tree.js";
import { colorToHex } from "../utils/color.js";
import { datasetTypeColor, nodeDatasetShapeMap } from "./parse.js";
import { isManualLeafLabelDataset, isManualNodeSymbolDataset, leafLabelStyleFromRow } from "./manual.js";
import { labelPatternToken, parseLabelPattern, resolveDatasetLeafTargets, resolveDatasetNodeTargets } from "./matching.js";

export const labelRulesDatasetName = "Label style rules";

export const symbolRulesDatasetName = "Symbol style rules";

export function isLabelRulesDataset(dataset) {
  return dataset?.type === "LEAF_LABEL" && (dataset.labelRules === true || dataset.name === labelRulesDatasetName);
}

export function isSymbolRulesDataset(dataset) {
  return dataset?.type === "NODE" && (dataset.symbolRules === true || dataset.name === symbolRulesDatasetName);
}

/** Whether the dataset is one of the two style rules datasets (matched live, never stored). */
export function isStyleRulesDataset(dataset) {
  return isLabelRulesDataset(dataset) || isSymbolRulesDataset(dataset);
}

/**
 * The node symbol style a node dataset row gives one node (null when the row sets nothing).
 * `defaults` are the dataset's own settings (config.node: node_size, shape, fill, scope,
 * border_color, border_width), used for whatever the row leaves empty.
 */
export function nodeSymbolStyleFromRow(row, nodeId, datasetId, defaults = {}) {
  const has = (value) => value !== undefined && value !== null && value !== "";
  const number = (value, min, strict) => {
    const parsed = has(value) ? Number(value) : NaN;
    return Number.isFinite(parsed) && (strict ? parsed > min : parsed >= min) ? parsed : undefined;
  };
  const shape = row.shape ?? (has(defaults.shape) ? nodeDatasetShapeMap.get(String(defaults.shape).toLowerCase()) : undefined);
  const fillColor = row.fillColor ?? (has(defaults.fill) ? defaults.fill : undefined);
  const borderColor = row.borderColor ?? (has(defaults.border_color) ? defaults.border_color : undefined);
  const borderWidth = row.borderWidth ?? number(defaults.border_width, 0, false);
  const size = row.size ?? number(defaults.node_size, 0, true);
  const defaultScope = has(defaults.scope) && String(defaults.scope).toLowerCase() === "clade" ? "clade" : "node";
  const style = { nodeId, scope: row.scope || defaultScope, sourceDatasetId: datasetId, sourceDatasetType: "NODE" };
  let hasEffect = false;
  if (shape !== undefined) {
    style.shape = shape;
    hasEffect = true;
  }
  if (fillColor !== undefined) {
    style.fillColor = colorToHex(fillColor, "#000000");
    hasEffect = true;
  }
  if (borderColor !== undefined) {
    style.borderColor = colorToHex(borderColor, "#000000");
    hasEffect = true;
  }
  if (borderWidth !== undefined) {
    style.borderWidth = borderWidth;
    hasEffect = true;
  }
  if (size !== undefined) {
    style.size = size;
    hasEffect = true;
  }
  return hasEffect ? style : null;
}

const noEffects = Object.freeze({ labelStyles: [], nodeStyles: [] });

// The rules datasets of one kind to match, in list order. The first one's rows are replaced by the
// open window's draft (shown even when the dataset is switched off, or missing).
function ruleSources(datasets, isRules, draftRows, draftId) {
  const sources = [];
  let first = true;
  datasets.forEach((dataset) => {
    if (!isRules(dataset)) return;
    const isDraft = first && draftRows !== null;
    first = false;
    if (!dataset.enabled && !isDraft) return;
    sources.push({ id: dataset.id, rows: isDraft ? draftRows : dataset.rows || [], defaults: dataset.config?.node || {} });
  });
  if (first && draftRows?.length) sources.push({ id: draftId, rows: draftRows, defaults: {} });
  return sources.filter((source) => source.rows.length);
}

/**
 * The label and symbol styles the style rules give this tree, worked out afresh (they are not
 * stored with the tree). Switched-off rules datasets are skipped.
 * @param {{ datasets: any[], tree: any, settings: any, draft?: { labelRows: any[], symbolRows: any[] } | null }} input
 *   draft: the rows of the open Style rules window, shown instead of the saved ones.
 * @returns {{ labelStyles: any[], nodeStyles: any[] }} In row order (later rows win), each style
 *   marked ruleStyle: true.
 */
export function liveRuleEffects({ datasets, tree, settings, draft = null }) {
  if (!tree) return noEffects;
  const labelSources = ruleSources(datasets, isLabelRulesDataset, draft ? draft.labelRows : null, "draft-label-rules");
  const symbolSources = ruleSources(datasets, isSymbolRulesDataset, draft ? draft.symbolRows : null, "draft-symbol-rules");
  if (!labelSources.length && !symbolSources.length) return noEffects;

  const leaves = collectLeaves(tree);
  const indexes = buildTreeIndexes(tree);
  const labelStyles = [];
  const nodeStyles = [];
  labelSources.forEach(({ id, rows }) => {
    rows.forEach((row, rowIndex) => {
      resolveDatasetLeafTargets(row, indexes, leaves).forEach((leaf) => {
        const style = leafLabelStyleFromRow(row, leaf.id, id, settings);
        if (style) labelStyles.push({ ...style, ruleStyle: true, id: `${id}:${rowIndex}:${leaf.id}` });
      });
    });
  });
  symbolSources.forEach(({ id, rows, defaults }) => {
    rows.forEach((row, rowIndex) => {
      resolveDatasetNodeTargets(row, indexes, leaves).forEach((node) => {
        const style = nodeSymbolStyleFromRow(row, node.id, id, defaults);
        if (style) nodeStyles.push({ ...style, ruleStyle: true, id: `${id}:${rowIndex}:${node.id}` });
      });
    });
  });
  return { labelStyles, nodeStyles };
}

/**
 * The styles in effect, in the order the canvas merges them (later wins): styles from other
 * datasets, then the rules, then styles made by hand on one node (including the Manual leaf
 * labels dataset's), so a hand-made style beats a rule and a rule beats an imported dataset.
 * @param {any[]} stored The datasets' styles (datasetEffects) and the tree's stored hand-made ones.
 * @param {any[]} rules From liveRuleEffects.
 * @param {Set<string>} manualDatasetIds Datasets whose styles count as made by hand.
 */
export function orderStylesWithRules(stored, rules, manualDatasetIds = new Set()) {
  const isHandMade = (style) => !style.sourceDatasetId || manualDatasetIds.has(style.sourceDatasetId);
  return [...stored.filter((style) => !isHandMade(style)), ...rules, ...stored.filter(isHandMade)];
}

/** Ids of the datasets whose styles count as made by hand (see orderStylesWithRules). */
export function manualStyleDatasetIds(datasets) {
  return new Set(datasets
    .filter((dataset) => isManualLeafLabelDataset(dataset) || isManualNodeSymbolDataset(dataset))
    .map((dataset) => dataset.id));
}

// ---------------------------------------------------------------- the rules window

/** Label style properties of a rule: leaf_label row fields of the same names. */
export const ruleLabelFields = ["fontColor", "fontStyle", "fontSize", "backgroundColor"];

/** Symbol properties of a rule, and the node dataset row fields they are saved as. */
export const ruleSymbolFields = {
  nodeShape: "shape",
  nodeSize: "size",
  nodeFill: "fillColor",
  nodeBorderColor: "borderColor",
  nodeBorderWidth: "borderWidth"
};

let ruleKeyCounter = 0;

function nextRuleKey() {
  ruleKeyCounter += 1;
  return `rule-${ruleKeyCounter}`;
}

/** A new rule: every tip containing the text, changing nothing yet. */
export function emptyLabelRule(text = "") {
  return { key: nextRuleKey(), operator: "CONTAINS", ignoreCase: false, text };
}

// The match part of a rule from a row id. An id that is not a pattern (a tip name) becomes
// "name is".
function ruleMatchFromToken(token) {
  const pattern = parseLabelPattern(token);
  return {
    operator: pattern?.operator ?? "EQUALS",
    ignoreCase: pattern?.ignoreCase ?? false,
    text: pattern ? pattern.text : token
  };
}

function rowToken(row) {
  return String(row.id ?? row.tipNode ?? "");
}

function hasSymbol(rule) {
  return Object.keys(ruleSymbolFields).some((field) => rule[field] !== undefined);
}

function hasLabelStyle(rule) {
  return ruleLabelFields.some((field) => rule[field] !== undefined);
}

/**
 * The rules for the window from the two datasets' rows. A symbol row joins the first rule with the
 * same id that has no symbol yet (the rule it was saved from); otherwise it becomes a rule of its own.
 */
export function rulesFromRows(labelRows = [], symbolRows = []) {
  const rules = labelRows.map((row) => {
    const rule = { key: nextRuleKey(), ...ruleMatchFromToken(rowToken(row)) };
    ruleLabelFields.forEach((field) => {
      if (row[field] !== undefined) rule[field] = row[field];
    });
    return rule;
  });
  symbolRows.forEach((row) => {
    const token = rowToken(row);
    let rule = rules.find((item) => labelPatternToken(item) === token && !hasSymbol(item));
    if (!rule) {
      rule = { key: nextRuleKey(), ...ruleMatchFromToken(token) };
      rules.push(rule);
    }
    Object.entries(ruleSymbolFields).forEach(([field, rowField]) => {
      if (row[rowField] !== undefined) rule[field] = row[rowField];
    });
  });
  return rules;
}

/**
 * The rows the rules are saved as: a leaf_label row for each rule with a label style and a node row
 * for each rule with a symbol style. Rules without text or without any style are left out.
 */
export function rulesToRows(rules) {
  const labelRows = [];
  const symbolRows = [];
  rules.forEach((rule) => {
    if (!rule.text) return;
    const id = labelPatternToken(rule);
    if (hasLabelStyle(rule)) {
      const row = { id, tipNode: id, newLabel: "", hasNewLabel: false };
      ruleLabelFields.forEach((field) => {
        if (rule[field] !== undefined) row[field] = rule[field];
      });
      labelRows.push(row);
    }
    if (hasSymbol(rule)) {
      const row = { id, tipNode: id, scope: "node" };
      Object.entries(ruleSymbolFields).forEach(([field, rowField]) => {
        if (rule[field] !== undefined) row[rowField] = rule[field];
      });
      symbolRows.push(row);
    }
  });
  return { labelRows, symbolRows };
}

/** Whether a rule changes anything when it matches. */
export function labelRuleHasStyle(rule) {
  return hasLabelStyle(rule) || hasSymbol(rule);
}

/**
 * The tips a rule matches in a tree's tip list ({ count, error }).
 * @param {any} rule
 * @param {any[]} leaves
 */
export function labelRuleMatchCount(rule, leaves) {
  const pattern = parseLabelPattern(labelPatternToken(rule));
  if (!pattern || pattern.error) return { count: 0, error: pattern?.error || "" };
  if (!rule.text) return { count: 0, error: "" };
  let count = 0;
  for (const leaf of leaves) {
    if (pattern.test(String(leaf.name || leaf.id))) count += 1;
  }
  return { count, error: "" };
}

// The datasets with one rules dataset holding these rows: created when missing, removed when there
// are no rows left, its TOML rebuilt from the rows.
function datasetsWithRuleRows(datasets, rows, { isRules, name, type, flag }, id) {
  const index = datasets.findIndex(isRules);
  if (!rows.length) return index < 0 ? datasets : datasets.filter((_, itemIndex) => itemIndex !== index);
  if (index < 0) {
    return [...datasets, {
      id,
      name,
      type,
      color: datasetTypeColor(type),
      enabled: true,
      [flag]: true,
      items: rows.length,
      rows,
      config: { general: { name } }
    }];
  }
  return datasets.map((dataset, itemIndex) => (itemIndex === index ? {
    ...dataset,
    sourceContent: null,
    [flag]: true,
    enabled: true,
    rows,
    items: rows.length,
    matched: rows.length,
    skipped: 0,
    unmatchedRows: []
  } : dataset));
}

/**
 * The datasets with the Label style rules and Symbol style rules datasets holding these rows.
 * @param {any[]} datasets
 * @param {{ labelRows: any[], symbolRows: any[] }} rows From rulesToRows.
 * @param {{ labelId?: string, symbolId?: string }} [ids] Ids for datasets that are created.
 */
export function datasetsWithStyleRules(datasets, { labelRows, symbolRows }, ids = {}) {
  const withLabels = datasetsWithRuleRows(datasets, labelRows, {
    isRules: isLabelRulesDataset, name: labelRulesDatasetName, type: "LEAF_LABEL", flag: "labelRules"
  }, ids.labelId ?? crypto.randomUUID());
  return datasetsWithRuleRows(withLabels, symbolRows, {
    isRules: isSymbolRulesDataset, name: symbolRulesDatasetName, type: "NODE", flag: "symbolRules"
  }, ids.symbolId ?? crypto.randomUUID());
}
