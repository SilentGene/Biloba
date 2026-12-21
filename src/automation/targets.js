// How automation commands (src/automation/commands.js) find trees, nodes and datasets from what an
// AI client writes. Nodes are named the way dataset rows name them (docs/formats/dataset/index.md):
// a tip name, "first tip|last tip" or ["first tip", "last tip"] for the clade they span, a clade
// name, a tip name pattern such as CONTAINS==GCA, or an internal id ("n-12") as a last resort.

import { annotationsFromNewick, normalizeCladeAnnotations } from "../cladeAnnotations.js";
import { resolveDatasetLabelPattern } from "../datasets/matching.js";
import { cachedNewickTree } from "../io/newick.js";
import { createNodeRefs } from "../io/nodeRefs.js";
import { buildTreeIndexes, collectLeaves, countLeaves, lcaForTips } from "../model/tree.js";

/** An error meant for the AI client: what went wrong and how to put it right. */
export class AutomationError extends Error {}

export function fail(message) {
  throw new AutomationError(message);
}

export function activeTab(present) {
  return present.treeTabs.find((tab) => tab.id === present.activeTreeId) || null;
}

export function requireActiveTab(present) {
  return activeTab(present) || fail("No tree is open. Open a file (open_file) or add a tree (new_tree) first.");
}

/** The tabs of the active file, in order. */
export function activeFileTabs(present) {
  const tab = activeTab(present);
  if (!tab) return [];
  const fileId = tab.fileId || tab.id;
  return present.treeTabs.filter((item) => (item.fileId || item.id) === fileId);
}

/** A tree tab by id, name or position (1-based) among all open trees. */
export function findTab(present, tree) {
  if (tree === undefined || tree === null || tree === "") return requireActiveTab(present);
  const tabs = present.treeTabs;
  const text = String(tree);
  const byId = tabs.find((tab) => tab.id === text);
  if (byId) return byId;
  const byName = tabs.filter((tab) => tab.name === text);
  if (byName.length === 1) return byName[0];
  if (byName.length > 1) fail(`${byName.length} open trees are named "${text}"; use the tree's id from get_session.`);
  if (/^\d+$/.test(text) && tabs[Number(text) - 1]) return tabs[Number(text) - 1];
  return fail(`No open tree "${text}". Open trees: ${tabs.map((tab, index) => `${index + 1}. ${tab.name} (${tab.id})`).join("; ") || "none"}.`);
}

/** Everything about a tab's tree that targets need, built once per call. */
export function treeContext(tab) {
  const tree = cachedNewickTree(tab.newick);
  const indexes = buildTreeIndexes(tree);
  const leaves = collectLeaves(tree);
  const refs = createNodeRefs(tree);
  const cladeNames = normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick));
  const cladeNameById = new Map(cladeNames.filter((item) => item.nodeId && item.text.trim()).map((item) => [item.nodeId, item.text]));
  return { tab, tree, indexes, leaves, refs, cladeNameById };
}

/** How a node is reported to the client. */
export function describeNode(context, node) {
  const isTip = !node.children.length;
  /** @type {Record<string, any>} */
  const item = {
    ref: context.refs.toDatasetToken(node.id),
    id: node.id,
    kind: isTip ? "tip" : "internal"
  };
  if (isTip) item.name = node.name;
  else {
    const cladeName = context.cladeNameById.get(node.id);
    if (cladeName) item.clade_name = cladeName;
    item.tips = countLeaves(node);
    if (node.support !== undefined && node.support !== "") item.support = node.support;
  }
  if (node.length) item.length = node.length;
  if (context.nodeTime) Object.assign(item, context.nodeTime(node));
  return item;
}

function similarTipNames(context, text, limit = 5) {
  const needle = text.toLowerCase();
  const names = context.leaves.map((leaf) => leaf.name).filter(Boolean);
  const close = names.filter((name) => name.toLowerCase().includes(needle) || needle.includes(name.toLowerCase()));
  return close.slice(0, limit);
}

function notFound(context, text) {
  const similar = similarTipNames(context, text);
  return fail(`No node "${text}" in tree "${context.tab.name}".${similar.length ? ` Similar tip names: ${similar.join(", ")}.` : ""} Use find_nodes to look nodes up.`);
}

function lcaOf(context, first, last) {
  const a = context.indexes.tipLookup.get(first);
  const b = context.indexes.tipLookup.get(last);
  if (!a) notFound(context, first);
  if (!b) notFound(context, last);
  return lcaForTips(a, b, context.indexes.parentById) || fail(`Tips "${first}" and "${last}" have no common ancestor.`);
}

/**
 * The nodes a target names.
 * @param {ReturnType<typeof treeContext>} context
 * @param {unknown} target
 * @param {{ multiple?: boolean }} [options] multiple: tip name patterns are allowed (several tips).
 * @returns {any[]}
 */
export function resolveTarget(context, target, { multiple = false } = {}) {
  if (Array.isArray(target)) {
    if (target.length === 1) return resolveTarget(context, String(target[0]), { multiple: false });
    if (target.length === 2) return [lcaOf(context, String(target[0]), String(target[1]))];
    return fail("A node given as a list names one tip [\"tip\"] or the clade of two tips [\"first tip\", \"last tip\"].");
  }
  if (typeof target !== "string" || !target.trim()) return fail("A node target must be a tip name, a clade name, \"first|last\", [\"first\", \"last\"] or a pattern such as CONTAINS==text.");
  const text = target;
  const byId = context.indexes.nodeById.get(text);
  if (byId && /^n-\d+$/.test(text)) return [byId];
  const tip = context.indexes.tipLookup.get(text);
  if (tip && !tip.children.length && tip.name === text) return [tip];
  const pattern = resolveDatasetLabelPattern(text, context.leaves);
  if (pattern !== null) {
    if (!multiple) fail(`"${text}" is a pattern that can match several tips; this command needs one node.`);
    if (!pattern.length) fail(`The pattern "${text}" matches no tip of tree "${context.tab.name}".`);
    return pattern;
  }
  for (const [id, name] of context.cladeNameById) {
    if (name === text) return [context.indexes.nodeById.get(id)];
  }
  if (text.includes("|")) {
    const parts = text.split("|").map((part) => part.trim());
    if (parts.length === 2 && parts[0] && parts[1]) return [lcaOf(context, parts[0], parts[1])];
  }
  return notFound(context, text);
}

/** One node; fails when the target names several. */
export function resolveOne(context, target) {
  return resolveTarget(context, target)[0];
}

/**
 * The nodes of a list of targets, each once, in order. In the list a clade of two tips is written
 * "first|last" or as a nested pair [["first", "last"]]; a single string is one target.
 */
export function resolveMany(context, targets) {
  const list = Array.isArray(targets) ? targets : [targets];
  const seen = new Set();
  const nodes = [];
  for (const target of list) {
    for (const node of resolveTarget(context, target, { multiple: true })) {
      if (seen.has(node.id)) continue;
      seen.add(node.id);
      nodes.push(node);
    }
  }
  if (!nodes.length) fail("No nodes given.");
  return nodes;
}

/** A dataset by id or name. */
export function findDataset(present, dataset) {
  const text = String(dataset ?? "");
  const byId = present.datasets.find((item) => item.id === text);
  if (byId) return byId;
  const byName = present.datasets.filter((item) => item.name === text);
  if (byName.length === 1) return byName[0];
  if (byName.length > 1) fail(`${byName.length} datasets are named "${text}"; use the dataset's id from get_session.`);
  return fail(`No dataset "${text}". Datasets: ${present.datasets.map((item) => `${item.name} (${item.id})`).join("; ") || "none"}.`);
}

/** A legend by id or title. */
export function findLegend(present, legend) {
  const text = String(legend ?? "");
  const legends = present.legends || [];
  const byId = legends.find((item) => item.id === text);
  if (byId) return byId;
  const byTitle = legends.filter((item) => item.title === text);
  if (byTitle.length === 1) return byTitle[0];
  return fail(`No legend "${text}". Legends: ${legends.map((item) => `${item.title} (${item.id})`).join("; ") || "none"}.`);
}
