import { parseNewickTree as readNewick, writeNewickTree as writeNewick } from "./io/newickText.js";
import { msg } from "./i18nCore.js";

const MIN_TIPS = 3;
const DISTANCE_EPSILON = 1e-12;

/**
 * Treemmer: drop the most redundant tips until a tip count or a share of the tree length is left.
 * @param {string} source Newick text.
 * @param {{ targetTips?: number, targetRelativeTreeLength?: number, seed?: number | null,
 *   onProgress?: (fraction: number) => void }} options `seed` (an integer) makes the random choice
 *   between the two tips of a closest pair repeatable; without it every run may differ.
 */
export function pruneNewickWithTreemmer(source, options = {}) {
  const tree = readNewick(source.trim());
  const originalTips = tree.leafList.length;
  const originalTreeLength = totalTreeLength(tree);
  const requestedTips = options.targetTips === undefined ? null : Number(options.targetTips);
  const targetRelativeTreeLength = options.targetRelativeTreeLength === undefined
    ? null
    : Number(options.targetRelativeTreeLength);

  if (originalTips < MIN_TIPS) throw new Error(msg("Treemmer pruning requires at least 3 leaves"));
  if (requestedTips === null && targetRelativeTreeLength === null) throw new Error(msg("Choose a Treemmer pruning target"));
  if (requestedTips !== null) {
    if (!Number.isInteger(requestedTips)) throw new Error(msg("Target leaf count must be an integer"));
    if (requestedTips < MIN_TIPS) throw new Error(msg("Treemmer keeps at least 3 leaves"));
    if (requestedTips >= originalTips) {
      return resultForTree(tree, originalTips, originalTreeLength);
    }
  }
  if (targetRelativeTreeLength !== null) {
    if (!Number.isFinite(targetRelativeTreeLength) || targetRelativeTreeLength <= 0 || targetRelativeTreeLength >= 1) {
      throw new Error(msg("Target relative tree length must be between 0 and 1"));
    }
    if (originalTreeLength <= DISTANCE_EPSILON) {
      throw new Error(msg("Percentage pruning requires a non-zero tree length"));
    }
  }

  const onProgress = options.onProgress;
  const random = randomSource(options.seed);
  while (shouldKeepPruning(tree, requestedTips, targetRelativeTreeLength, originalTreeLength)) {
    if (onProgress) {
      onProgress(requestedTips !== null
        ? (originalTips - tree.leafList.length) / (originalTips - requestedTips)
        : (1 - totalTreeLength(tree) / originalTreeLength) / (1 - targetRelativeTreeLength));
    }
    const pair = findClosestTreemmerPair(tree.leafList);
    if (!pair) throw new Error(msg("Treemmer could not find a neighboring leaf pair"));
    pruneLeaf(tree, pickLeafToPrune(pair, random));
    tree.clearCaches();
  }

  tree.reassignNodeIDs();
  return resultForTree(tree, originalTips, originalTreeLength);
}

// Port of Treemmer v0.3 find_N: compare tips only with nearby leaf neighbors.
function findClosestTreemmerPair(leaves) {
  let closest = null;
  for (const leaf of leaves) {
    const pairs = findTreemmerNeighborPairs(leaf);
    for (const pair of pairs) {
      if (!closest || pair.distance < closest.distance - DISTANCE_EPSILON) closest = pair;
    }
  }
  return closest;
}

function findTreemmerNeighborPairs(leaf) {
  const parent = leaf.parent;
  if (!parent) return [];

  const pairs = [];
  const parentHasLeafNeighbor = parent.children.some((child) => child !== leaf && child.isLeaf());
  for (const child of parent.children) {
    if (child === leaf || !child.isLeaf()) continue;
    pairs.push(pairForLeaves(leaf, child));
  }
  if (pairs.length || parent.isRoot()) return pairs;

  const secondDegreeLeafNeighbors = [];
  for (const child of parent.children) {
    if (child === leaf || child.isLeaf()) continue;
    for (const grandchild of child.children) {
      if (grandchild.isLeaf()) secondDegreeLeafNeighbors.push(grandchild);
    }
  }
  if (!parentHasLeafNeighbor && secondDegreeLeafNeighbors.length === 1) {
    pairs.push(pairForLeaves(leaf, secondDegreeLeafNeighbors[0]));
  }
  if (pairs.length) return pairs;

  const grandparent = parent.parent;
  if (!grandparent || grandparent.isRoot()) return pairs;
  const upstairsLeafNeighbors = grandparent.children.filter((child) => child.isLeaf());
  if (upstairsLeafNeighbors.length === 1) pairs.push(pairForLeaves(leaf, upstairsLeafNeighbors[0]));
  return pairs;
}

function pairForLeaves(a, b) {
  return { a, b, distance: leafDistance(a, b) };
}

function leafDistance(a, b) {
  const ancestorDistances = new Map();
  let cursor = a;
  let distance = 0;
  while (cursor) {
    ancestorDistances.set(cursor, distance);
    distance += branchLength(cursor);
    cursor = cursor.parent;
  }

  cursor = b;
  distance = 0;
  while (cursor) {
    const aDistance = ancestorDistances.get(cursor);
    if (aDistance !== undefined) return aDistance + distance;
    distance += branchLength(cursor);
    cursor = cursor.parent;
  }
  return Number.POSITIVE_INFINITY;
}

// Treemmer's default leaves_pair mode randomly drops one tip in the closest pair.
function pickLeafToPrune(pair, random) {
  return random() < 0.5 ? pair.a : pair.b;
}

// Math.random, or with a seed a small fixed generator (mulberry32) so a run can be repeated.
function randomSource(seed) {
  if (seed === undefined || seed === null || seed === "") return Math.random;
  const value = Number(seed);
  if (!Number.isInteger(value)) throw new Error(msg("The random seed must be an integer"));
  let state = value >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function pruneLeaf(tree, leaf) {
  const parent = leaf.parent;
  if (!parent) throw new Error(msg("Cannot prune the root"));

  parent.removeChild(leaf);
  let cursor = parent;
  while (cursor.children.length === 1) {
    const onlyChild = cursor.children[0];
    const inheritedLength = branchLength(cursor) + branchLength(onlyChild);
    if (!cursor.parent) {
      cursor.removeChild(onlyChild);
      onlyChild.branchLength = undefined;
      onlyChild.parent = undefined;
      tree.root = onlyChild;
      return;
    }

    const grandparent = cursor.parent;
    const cursorIndex = grandparent.children.indexOf(cursor);
    cursor.removeChild(onlyChild);
    grandparent.children.splice(cursorIndex, 1, onlyChild);
    onlyChild.parent = grandparent;
    onlyChild.branchLength = inheritedLength;
    cursor.parent = undefined;
    cursor = grandparent;
  }
}

function branchLength(node) {
  return Number.isFinite(node.branchLength) ? Math.max(0, node.branchLength) : 0;
}

function shouldKeepPruning(tree, targetTips, targetRelativeTreeLength, originalTreeLength) {
  if (tree.leafList.length <= MIN_TIPS) return false;
  if (targetTips !== null) return tree.leafList.length > targetTips;
  return totalTreeLength(tree) / originalTreeLength > targetRelativeTreeLength;
}

function totalTreeLength(tree) {
  return tree.nodeList.reduce((sum, node) => sum + branchLength(node), 0);
}

function resultForTree(tree, originalTips, originalTreeLength) {
  const treeLength = totalTreeLength(tree);
  return {
    newick: writeNewick(tree),
    originalTips,
    remainingTips: tree.leafList.length,
    prunedTips: originalTips - tree.leafList.length,
    relativeTreeLength: originalTreeLength > DISTANCE_EPSILON ? treeLength / originalTreeLength : null
  };
}
