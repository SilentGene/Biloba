import { mergeDefinedStyleEntries } from "./styles.js";
import { formatTimeValue, nodeInterval } from "./timeTree.js";

export const emptyTreeStats = { rows: [], leaves: 0 };

export const emptyNodeLabelRange = { values: [], min: 0, max: 100 };

/**
 * Copy a tree for display: sort children by size, apply rotations, and collapse clades.
 * @param {import("./types.js").TreeNode} node
 * @param {"sorted" | "reverse-sorted" | "not-sorted"} [sorting]
 * @param {{ collapsedNodeIds?: Set<string>, rotatedNodeIds?: Set<string> }} [edits]
 * @param {boolean} [respectCollapse]
 * @returns {import("./types.js").ViewNode}
 */
export function cloneTreeForView(node, sorting = "sorted", edits = {}, respectCollapse = true) {
  const isCollapsed = respectCollapse && edits.collapsedNodeIds?.has(node.id);
  const collapsedSnapshot = isCollapsed ? cloneTreeForView(node, sorting, edits, false) : null;
  const clonedChildren = isCollapsed ? [] : node.children.map((child) => cloneTreeForView(child, sorting, edits, respectCollapse));
  if (sorting !== "not-sorted" && clonedChildren.length) {
    clonedChildren.sort((a, b) => {
      const delta = countLeaves(a) - countLeaves(b);
      return sorting === "reverse-sorted" ? -delta : delta;
    });
  }
  if (edits.rotatedNodeIds?.has(node.id)) clonedChildren.reverse();
  return {
    ...node,
    collapsed: isCollapsed,
    collapsedSnapshot,
    originalChildCount: node.children.length,
    children: clonedChildren
  };
}

/**
 * @param {import("./types.js").TreeNode} node
 * @returns {number}
 */
export function countLeaves(node) {
  if (!node.children.length) return 1;
  return node.children.reduce((sum, child) => sum + countLeaves(child), 0);
}

/**
 * @param {import("./types.js").TreeNode} node
 * @param {import("./types.js").TreeNode[]} [leaves]
 * @returns {import("./types.js").TreeNode[]}
 */
export function collectLeaves(node, leaves = []) {
  if (!node.children.length) leaves.push(node);
  else node.children.forEach((child) => collectLeaves(child, leaves));
  return leaves;
}

/**
 * @param {import("./types.js").TreeNode} root
 * @returns {import("./types.js").TreeIndexes}
 */
export function buildTreeIndexes(root) {
  const nodeById = new Map();
  const parentById = new Map();
  const tipLookup = new Map();
  function walk(node, parent = null) {
    nodeById.set(node.id, node);
    if (parent) parentById.set(node.id, parent);
    if (!node.children.length) {
      tipLookup.set(node.id, node);
      if (node.name) tipLookup.set(node.name, node);
    }
    node.children.forEach((child) => walk(child, node));
  }
  walk(root);
  return { nodeById, parentById, tipLookup };
}

/**
 * The closest common ancestor of two tips.
 * @param {import("./types.js").TreeNode} a
 * @param {import("./types.js").TreeNode} b
 * @param {Map<string, import("./types.js").TreeNode>} parentById
 * @returns {import("./types.js").TreeNode | null}
 */
export function lcaForTips(a, b, parentById) {
  const ancestors = new Set();
  let cursor = a;
  while (cursor) {
    ancestors.add(cursor.id);
    cursor = parentById.get(cursor.id);
  }
  cursor = b;
  while (cursor) {
    if (ancestors.has(cursor.id)) return cursor;
    cursor = parentById.get(cursor.id);
  }
  return null;
}

export function collectTipSearchOptions(root, labelStyles = []) {
  const leaves = collectLeaves(root);
  const indexes = buildTreeIndexes(root);
  function styleForLeaf(leafId) {
    const matches = [];
    labelStyles.forEach((style) => {
      if ((style.kind || "tip") !== "tip") return;
      const metaNode = indexes.nodeById.get(style.nodeId);
      if (!metaNode) return;
      if (style.scope === "node" && style.nodeId === leafId) matches.push(style);
      if (style.scope === "clade" && collectLeaves(metaNode).some((leaf) => leaf.id === leafId)) matches.push(style);
    });
    return mergeDefinedStyleEntries(matches);
  }
  return leaves.map((leaf) => {
    const originalLabel = leaf.name || leaf.id;
    const style = styleForLeaf(leaf.id);
    const activeLabel = style?.hasTextOverride ? style.text : originalLabel;
    return {
      id: leaf.id,
      label: activeLabel,
      originalLabel,
      searchText: `${activeLabel} ${originalLabel} ${leaf.id}`.toLowerCase()
    };
  });
}

/**
 * @param {import("./types.js").TreeNode} node
 * @returns {string[]}
 */
export function leafLabelsInClade(node) {
  return collectLeaves(node).map((leaf) => leaf.name || leaf.id);
}

export function expandCollapsedGeometryTree(node) {
  const source = node.collapsedSnapshot || node;
  return {
    ...source,
    collapsed: node.collapsed,
    children: node.collapsedSnapshot
      ? node.collapsedSnapshot.children
      : node.children.map(expandCollapsedGeometryTree)
  };
}

export function collectTree(node, depth = 0, parent = null, rows = [], distance = 0) {
  const current = { ...node, depth, parent, leaves: 0, distance };
  rows.push(current);
  if (!node.children.length) {
    current.leaves = 1;
    return { rows, leaves: 1 };
  }
  current.leaves = node.children.reduce((sum, child) => sum + collectTree(child, depth + 1, current, rows, distance + child.length).leaves, 0);
  return { rows, leaves: current.leaves };
}

const numberPattern = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?";
const supportPairPattern = new RegExp(`^\\s*(${numberPattern})\\s*/\\s*(${numberPattern})\\s*$`, "i");

/**
 * IQ-TREE writes two support values on a node as "SH-aLRT/UFBoot", e.g. "76.5/88". Biloba
 * reads the first as SH-aLRT and the second as Bootstrap.
 * @param {string} label
 * @returns {{ bootstrap: string, shAlrt: string } | null} The two values as written, or null.
 */
export function parseSupportPair(label) {
  const match = typeof label === "string" ? supportPairPattern.exec(label) : null;
  return match ? { shAlrt: match[1], bootstrap: match[2] } : null;
}

/**
 * The text a branch label shows for a support source ("bootstrap", "sh-alrt" or "original").
 * The support value is the node's own (a numeric label or a [&support=…] attribute); a node
 * without one shows its name, as before.
 * @param {{ name?: string, support?: string }} node
 * @param {string} source
 */
export function supportLabelText(node, source) {
  const name = node.name || "";
  if (source === "original") return name;
  const value = node.support ?? name;
  const pair = parseSupportPair(value);
  if (source === "sh-alrt") return pair ? pair.shAlrt : "";
  return pair ? pair.bootstrap : value;
}

/**
 * @typedef {object} NodeValueContext What branch labels need besides the node itself.
 * @property {Map<string, number> | null} [ages] Node ages (model/timeTree.js) when the tree is shown as a time tree.
 * @property {import("./timeTree.js").TimeScale | null} [scale] How ages are shown.
 * @property {string | null} [intervalKey] The node age interval attribute.
 * @property {number | null} [decimals] Decimal places for numbers; null keeps the automatic form.
 */

/**
 * @param {any} node
 * @param {string} source
 * @param {NodeValueContext} [context]
 */
export function nodeLabelNumericValue(node, source, context) {
  if (source === "branch-length") return Number.isFinite(node.length) ? node.length : null;
  if (source === "node-age") {
    const age = context?.ages?.get(node.id);
    return age === undefined || !context?.scale ? null : context.scale.value(age);
  }
  if (source === "age-interval") return null;
  if (source === "sh-alrt" && !parseSupportPair(node.support ?? node.name)) return null;
  if (source === "bootstrap" || source === "sh-alrt") {
    const numeric = Number(supportLabelText(node, source));
    return Number.isFinite(numeric) ? numeric : null;
  }
  return null;
}

/**
 * The text and number a branch label shows for a node.
 * @param {any} node
 * @param {string} source bootstrap, sh-alrt, original, node-id, branch-length, node-age or age-interval.
 * @param {NodeValueContext} [context]
 * @returns {{ text: string, numeric: number | null }}
 */
export function nodeLabelValue(node, source, context = {}) {
  const decimals = Number.isInteger(context.decimals) && context.decimals >= 0 ? Math.min(context.decimals, 12) : null;
  if (source === "node-id") return { text: node.id, numeric: null };
  if (source === "original") return { text: node.name || "", numeric: null };
  if (source === "branch-length") {
    const length = Number.isFinite(node.length) ? node.length : 0;
    return { text: length.toFixed(decimals ?? 4), numeric: length };
  }
  if (source === "node-age") {
    const numeric = nodeLabelNumericValue(node, source, context);
    return numeric === null ? { text: "", numeric: null } : { text: formatTimeValue(numeric, decimals), numeric };
  }
  if (source === "age-interval") {
    const interval = context.scale ? nodeInterval(node, context.intervalKey) : null;
    if (!interval) return { text: "", numeric: null };
    const [low, high] = interval.map((age) => context.scale.value(age)).sort((a, b) => a - b);
    return { text: `[${formatTimeValue(low, decimals)}, ${formatTimeValue(high, decimals)}]`, numeric: null };
  }
  const text = supportLabelText(node, source);
  const numeric = nodeLabelNumericValue(node, source, context);
  return { text: decimals !== null && numeric !== null ? numeric.toFixed(decimals) : text, numeric };
}

/** @param {string} source */
export function nodeLabelSourceHasRange(source) {
  return source !== "node-id" && source !== "original" && source !== "age-interval";
}

/**
 * @param {any} root
 * @param {string} source
 * @param {NodeValueContext} [context]
 */
export function collectNodeLabelRange(root, source, context) {
  const values = [];
  function walk(node) {
    if (node.children.length) {
      const numeric = nodeLabelNumericValue(node, source, context);
      if (numeric !== null) values.push(numeric);
    }
    node.children.forEach(walk);
  }
  walk(root);
  const uniqueValues = [...new Set(values)].sort((a, b) => a - b);
  return {
    values: uniqueValues,
    min: uniqueValues.length ? uniqueValues[0] : 0,
    max: uniqueValues.length ? uniqueValues[uniqueValues.length - 1] : 100
  };
}

// True for a support value: a number, or a pair of numbers such as IQ-TREE's "76.5/88".
export function isNumericNodeLabel(value) {
  return typeof value === "string" && (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()) || parseSupportPair(value) !== null);
}
