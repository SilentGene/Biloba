import { read } from "phylojs";
import { collectLeaves, collectTree, countLeaves } from "../model/tree.js";
import { timeTreeInfo } from "../model/timeTree.js";
import { newickProblem } from "./newickCheck.js";
import { readNexusTrees } from "./nexusTrees.js";
import { displaySupport, parseNewickTree as readNewick, writeNewickTree } from "./newickText.js";
import { t } from "../i18nCore.js";

/**
 * Parse Newick text into Biloba's tree shape (children ladderised).
 * @param {string} source
 * @returns {import("../model/types.js").TreeNode}
 */
export function parseNewick(source) {
  const phyloTree = readNewick(withoutRootingComment(source));
  phyloTree.ladderise();
  return normalizePhyloNode(phyloTree.root);
}

const parsedCache = new Map();
const parsedCacheSize = 16;

/**
 * The parsed tree for a Newick text, parsed once and shared: the same text always gives the same
 * object, so node ids stay the same and nothing derived from it has to be rebuilt. Callers must
 * not change the returned tree (copy it first, as `cloneTreeForView` does). Parse errors are not
 * cached.
 * @param {string} source
 * @returns {import("../model/types.js").TreeNode}
 */
export function cachedNewickTree(source) {
  const key = String(source ?? "");
  const cached = parsedCache.get(key);
  if (cached) {
    // Most recently used last, so the oldest entry is dropped first.
    parsedCache.delete(key);
    parsedCache.set(key, cached);
    return cached;
  }
  const tree = parseNewick(key);
  parsedCache.set(key, tree);
  if (parsedCache.size > parsedCacheSize) parsedCache.delete(parsedCache.keys().next().value);
  return tree;
}

const summaryCache = new Map();

// Tip and node counts of a Newick text, for lists of trees; { leaves: 0, nodes: 0 } if it does not parse.
export function newickSummary(source) {
  const key = String(source ?? "");
  if (summaryCache.has(key)) return summaryCache.get(key);
  let summary;
  try {
    const stats = collectTree(cachedNewickTree(key));
    summary = { leaves: stats.leaves, nodes: stats.rows.length };
  } catch {
    summary = { leaves: 0, nodes: 0 };
  }
  summaryCache.set(key, summary);
  if (summaryCache.size > 64) summaryCache.delete(summaryCache.keys().next().value);
  return summary;
}

const rootingComment = /^\s*\[&([RU])\]\s*/i;

// The Newick text without a leading [&R] / [&U] (rooted / unrooted), which phylojs cannot read.
export function withoutRootingComment(source) {
  return String(source ?? "").trim().replace(rootingComment, "");
}

/**
 * The Newick text starting with [&R] (rooted) or [&U] (unrooted), replacing any such mark it had.
 * @param {string} source
 * @param {boolean} rooted
 */
export function withRootingComment(source, rooted) {
  return `[&${rooted ? "R" : "U"}] ${withoutRootingComment(source)}`;
}

export function inferNewickRooted(source) {
  const text = String(source || "").trim();
  if (/^\[&R\]/i.test(text)) return true;
  if (/^\[&U\]/i.test(text)) return false;
  try {
    return readNewick(withoutRootingComment(text)).root.children.length === 2;
  } catch {
    return false;
  }
}

/**
 * Split text holding several Newick trees into one string per tree.
 * @param {string} source
 * @returns {string[]}
 */
export function splitNewickTrees(source) {
  const trees = [];
  let start = 0;
  let depth = 0;
  let inQuote = false;
  let quote = "";
  let escaped = false;
  const text = String(source || "");

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuote) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === quote) {
        inQuote = false;
      }
      continue;
    }
    if (char === "'" || char === "\"") {
      inQuote = true;
      quote = char;
      continue;
    }
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (char === ";" && depth === 0) {
      const tree = text.slice(start, index + 1).trim();
      if (tree) trees.push(tree);
      start = index + 1;
    }
  }

  const remainder = text.slice(start).trim();
  if (remainder) trees.push(remainder.endsWith(";") ? remainder : `${remainder};`);
  return trees;
}

// Throws a readable error when a tree cannot be shown, instead of letting a broken tree through.
/**
 * Throws a readable error when a tree cannot be shown.
 * @param {string} treeSource
 * @param {string} label How to name the tree in the error (usually the file name).
 * @returns {string} The same Newick text.
 */
export function checkedNewick(treeSource, label) {
  const problem = newickProblem(treeSource);
  if (problem) throw new Error(t("{label} is not a valid Newick tree: {problem}", { label, problem }));
  let tipCount;
  try {
    tipCount = countLeaves(cachedNewickTree(treeSource));
  } catch (error) {
    throw new Error(t("{label} is not a valid Newick tree: {message}", { label, message: error.message }));
  }
  if (tipCount < 2) throw new Error(t("{label} has fewer than 2 tips", { label }));
  return treeSource;
}

// phylojs looks up tree elements by unprefixed tag, and NeXML nodes
// by namespace. Older Biloba files declared only xmlns:nex on the root.
export function treeXmlForReader(text, format) {
  if (format !== "nexml" && format !== "phyloxml") return text;
  const root = format === "nexml" ? "nexml" : "phyloxml";
  const tag = text.match(/<(?:([\w.-]+):)?(nexml|phyloxml)\b[^>]*>/);
  if (!tag || tag[2] !== root) return text;
  if (format === "nexml" && !/\sxmlns\s*=/.test(tag[0])) {
    text = text.replace(tag[0], () => tag[0].slice(0, -1) + ' xmlns="http://www.nexml.org/2009">');
  }
  if (!tag[1]) return text;
  return text.replace(/<(\/?)([\w.-]+):([\w.-]+)(?=[\s/>])/g,
    (full, slash, prefix, name) => prefix === tag[1] ? "<" + slash + name : full);
}

export function convertTreeFileToTabs(file, format) {
  const baseName = file.name.replace(/\.[^.]+$/, "");
  const treeLabel = (index, count) => (count > 1 ? t("Tree {number} in {name}", { number: index + 1, name: file.name }) : file.name);
  if (format === "newick") {
    const trees = splitNewickTrees(file.content);
    if (!trees.length) throw new Error(t("No Newick tree found"));
    trees.forEach((treeSource, index) => checkedNewick(treeSource, treeLabel(index, trees.length)));
    return trees.map((treeSource, index) => ({
      name: trees.length > 1 ? `Tree ${index + 1}` : baseName,
      source: file.path,
      fileName: file.name,
      filePath: file.path,
      fileFormat: format,
      newick: withoutRootingComment(treeSource),
      rooted: inferNewickRooted(treeSource) || isRecognisedTimeTree(treeSource)
    }));
  }

  const trees = format === "nexus" ? readNexusTrees(file.content) : read(treeXmlForReader(file.content, format), format).map((tree) => ({ name: "", rooted: null, tree }));
  if (!trees.length) throw new Error(t("No {format} tree found", { format }));
  return trees.map(({ name, rooted, tree: phyloTree }, index) => {
    const newick = checkedNewick(writeNewickTree(phyloTree), treeLabel(index, trees.length));
    return {
      name: name || /** @type {any} */ (phyloTree).name || /** @type {any} */ (phyloTree).label || (trees.length > 1 ? `Tree ${index + 1}` : baseName),
      source: file.path,
      fileName: file.name,
      filePath: file.path,
      fileFormat: format,
      newick,
      // Same rule as Newick text: an [&R] / [&U] mark wins, else rooted when the root has two children.
      // A tree with node age intervals is rooted whatever it is marked (MCMCTree writes UTREE).
      rooted: (rooted ?? phyloTree.root.children.length === 2) || isRecognisedTimeTree(newick)
    };
  });
}

// Trees with node age intervals (BEAST, MCMCTree) come from a dated, rooted analysis and are rooted
// even when the program marks them unrooted. Being ultrametric alone is not enough: a tree with
// equal branch lengths, or one saved unrooted on purpose, keeps its mark.
function isRecognisedTimeTree(source) {
  try {
    return timeTreeInfo(cachedNewickTree(withoutRootingComment(source))).reason === "intervals";
  } catch {
    return false;
  }
}

export function countNewickNodes(source) {
  const summary = newickSummary(source);
  return summary.nodes || null;
}

export function totalTreeTabNodes(tabs) {
  const counts = tabs.map((tab) => countNewickNodes(tab.newick)).filter(Number.isFinite);
  return counts.length ? counts.reduce((sum, count) => sum + count, 0) : null;
}

/**
 * Tip names that more than one tip of a tree has, with how many have each, in tree order. A dataset
 * row or a saved node that names such a tip cannot tell them apart (a row styles only the last
 * one; tip name patterns still match all).
 * @param {string} source Newick text.
 * @returns {{ name: string, count: number }[]}
 */
export function duplicateTipNames(source) {
  const counts = new Map();
  for (const leaf of collectLeaves(cachedNewickTree(source))) {
    if (leaf.name) counts.set(leaf.name, (counts.get(leaf.name) || 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1).map(([name, count]) => ({ name, count }));
}

export function countNewickLeaves(source) {
  const summary = newickSummary(source);
  return summary.leaves || null;
}

export function totalTreeTabLeaves(tabs) {
  const counts = tabs.map((tab) => countNewickLeaves(tab.newick)).filter(Number.isFinite);
  return counts.length ? counts.reduce((sum, count) => sum + count, 0) : null;
}

/**
 * @param {any} node A phylojs node.
 * @returns {import("../model/types.js").TreeNode}
 */
export function normalizePhyloNode(node) {
  return {
    id: `n-${node.id}`,
    name: node.label || "",
    length: Number.isFinite(node.branchLength) ? node.branchLength : 0,
    annotation: node.annotation || {},
    support: displaySupport(node),
    children: node.children.map(normalizePhyloNode)
  };
}

export function rerootNewickAtNodeId(source, normalizedNodeId) {
  const nodeId = Number(String(normalizedNodeId).replace(/^n-/, ""));
  if (!Number.isFinite(nodeId)) throw new Error(t("Invalid node id"));
  const phyloTree = readNewick(source.trim());
  const targetNode = phyloTree.getNode(nodeId);
  if (!targetNode) throw new Error(t("Node not found"));
  phyloTree.reroot(targetNode);
  return writeNewickTree(phyloTree);
}

export function pruneNewickAtNodeId(source, normalizedNodeId) {
  const nodeId = Number(String(normalizedNodeId).replace(/^n-/, ""));
  if (!Number.isFinite(nodeId)) throw new Error(t("Invalid node id"));
  const phyloTree = readNewick(source.trim());
  const targetNode = phyloTree.getNode(nodeId);
  if (!targetNode) throw new Error(t("Node not found"));
  if (!targetNode.parent) throw new Error(t("Cannot prune the root node"));
  const prunedTipCount = targetNode.applyPreOrder((node) => (node.isLeaf() ? 1 : 0)).reduce((sum, value) => sum + value, 0);
  if (phyloTree.leafList.length - prunedTipCount < 2) throw new Error(t("Cannot prune below 2 remaining tips"));

  let cursor = targetNode.parent;
  cursor.removeChild(targetNode);
  while (cursor && cursor.children.length === 1) {
    const onlyChild = cursor.children[0];
    const cursorLength = Number.isFinite(cursor.branchLength) ? cursor.branchLength : 0;
    const childLength = Number.isFinite(onlyChild.branchLength) ? onlyChild.branchLength : 0;
    if (cursor.parent) {
      const parent = cursor.parent;
      const cursorIndex = parent.children.indexOf(cursor);
      cursor.removeChild(onlyChild);
      parent.children.splice(cursorIndex, 1, onlyChild);
      onlyChild.parent = parent;
      onlyChild.branchLength = cursorLength + childLength;
      cursor.parent = undefined;
      cursor = parent;
    } else {
      cursor.removeChild(onlyChild);
      onlyChild.parent = undefined;
      onlyChild.branchLength = undefined;
      phyloTree.root = onlyChild;
      cursor = null;
    }
  }
  phyloTree.clearCaches();
  phyloTree.reassignNodeIDs();
  return writeNewickTree(phyloTree);
}
