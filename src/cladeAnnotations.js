import { nodeName, nodeSupport, parseNewickTree, writeNewickTree } from "./io/newickText.js";

// Clade names are the names of internal nodes: the label in the Newick text, written as
// ")INT1:0.1" or, beside a support value, ")INT1[&support=90]:0.1" (io/newickText.js). How a
// name and its collapsed triangle look comes from node and branch datasets (datasets/effects.js);
// normalizeCladeAnnotations fills in the defaults.

export function normalizeCladeAnnotations(items = []) {
  if (!Array.isArray(items)) return [];
  const number = (value, fallback, min, max) => Number.isFinite(Number(value))
    ? Math.min(max, Math.max(min, Number(value))) : fallback;
  const triangleStyle = (item) => ({
    ...(/^#[\da-f]{6}$/i.test(item.triangleBorderColor || "") ? { triangleBorderColor: item.triangleBorderColor } : {}),
    ...(item.triangleBorderWidth != null && Number.isFinite(Number(item.triangleBorderWidth))
      ? { triangleBorderWidth: number(item.triangleBorderWidth, 1, 0, 100) } : {}),
    ...(/^#[\da-f]{6}$/i.test(item.triangleFillColor || "") ? { triangleFillColor: item.triangleFillColor } : {})
  });
  return items.filter((item) => item && typeof item.text === "string" && (item.text.trim() || Object.keys(triangleStyle(item)).length)).map((item) => ({
    nodeId: typeof item.nodeId === "string" ? item.nodeId : null,
    cladeKey: typeof item.cladeKey === "string" ? item.cladeKey : "",
    text: item.text,
    fontSize: number(item.fontSize, 14, 1, 200),
    color: /^#[\da-f]{6}$/i.test(item.color || "") ? item.color : "#333333",
    bold: item.bold === true,
    italic: item.italic === true,
    offsetX: number(item.offsetX, 12, -10000, 10000),
    offsetY: number(item.offsetY, 0, -10000, 10000),
    ...triangleStyle(item)
  }));
}

function cladeIndex(root) {
  const byId = new Map();
  const byKey = new Map();
  function visit(node) {
    node = node.collapsedSnapshot || node;
    const tips = node.children.length ? node.children.flatMap(visit) : [node.name ?? node.label ?? ""];
    const key = JSON.stringify([...tips].sort());
    if (node.children.length) {
      const id = typeof node.id === "number" ? `n-${node.id}` : node.id;
      byId.set(id, key);
      byKey.set(key, byKey.has(key) ? null : id);
    }
    return tips;
  }
  visit(root);
  return { byId, byKey };
}

export function cladeKeyForNode(node) {
  const source = node.collapsedSnapshot || node;
  return cladeIndex(source).byId.get(node.id) || "";
}

// The clade names of a Newick tree: the names of its internal nodes (not support values).
export function annotationsFromNewick(source) {
  if (!source) return [];
  const tree = parseNewickTree(source);
  // Keys of every clade are costly on big trees and needed only when some node has a name.
  let index = null;
  const items = [];
  const pending = [tree.root];
  while (pending.length) {
    const node = pending.pop();
    if (!node.children.length) continue;
    const text = nodeName(node);
    if (text) {
      const nodeId = `n-${node.id}`;
      index ??= cladeIndex(tree.root);
      items.push({ nodeId, cladeKey: index.byId.get(nodeId), text });
    }
    for (let child = node.children.length - 1; child >= 0; child -= 1) pending.push(node.children[child]);
  }
  return normalizeCladeAnnotations(items);
}

export function remapCladeAnnotations(items, previousSource, nextSource) {
  const before = cladeIndex(parseNewickTree(previousSource).root);
  const after = cladeIndex(parseNewickTree(nextSource).root);
  return normalizeCladeAnnotations(items).map((item) => {
    const cladeKey = item.cladeKey || before.byId.get(item.nodeId) || "";
    return { ...item, cladeKey, nodeId: after.byKey.get(cladeKey) || null };
  });
}

// Make the clade names the names of the tree's internal nodes. Support values are kept, as the
// support attribute, so the Newick writer can put them where the names leave room.
export function applyCladeAnnotations(tree, items) {
  const pending = [tree.root];
  while (pending.length) {
    const node = pending.pop();
    if (!node.children.length) continue;
    const support = nodeSupport(node);
    node.label = undefined;
    if (support !== undefined) node.annotation.support = support;
    for (const child of node.children) pending.push(child);
  }
  normalizeCladeAnnotations(items).forEach((item) => {
    if (!item.nodeId) return;
    const node = tree.getNode(Number(item.nodeId.replace(/^n-/, "")));
    if (node?.children.length && item.text.trim()) node.label = item.text;
  });
  return tree;
}

/**
 * Newick text of a tree with its clade names as internal node names (io/newickText.js rules).
 * @param {string} source
 * @param {any[]} [items] The clade annotations; by default those of the text itself.
 */
export function newickWithCladeNames(source, items) {
  const tree = parseNewickTree(String(source || "").trim());
  return writeNewickTree(applyCladeAnnotations(tree, items ?? annotationsFromNewick(source)));
}
