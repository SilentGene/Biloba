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
  const pairs = closestPairs(tree);
  let remainingTips = originalTips;
  let treeLength = originalTreeLength;
  const done = () => remainingTips <= MIN_TIPS || (requestedTips !== null
    ? remainingTips <= requestedTips
    : treeLength / originalTreeLength <= targetRelativeTreeLength);
  while (!done()) {
    onProgress?.(requestedTips !== null
      ? (originalTips - remainingTips) / (originalTips - requestedTips)
      : (1 - treeLength / originalTreeLength) / (1 - targetRelativeTreeLength));
    const pair = pairs.takeClosest();
    if (!pair) throw new Error(msg("Treemmer could not find a neighboring leaf pair"));
    const leaf = pickLeafToPrune(pair, random);
    const parent = leaf.parent;
    const sibling = parent.children.find((child) => child !== leaf);
    treeLength -= pruneLeaf(tree, leaf);
    remainingTips -= 1;
    pairs.updateAfterPruning(parent, sibling);
  }

  tree.clearCaches();
  tree.reassignNodeIDs();
  return resultForTree(tree, originalTips, originalTreeLength);
}

// The closest pair of neighboring tips, kept up to date while tips are dropped. Every node with tips
// among its children has one candidate pair, its closest; the candidates are in a binary heap.
// A dropped tip changes the candidates of a few nodes around it only, so nothing else is searched
// again; replaced candidates stay in the heap and are skipped when they come up.
function closestPairs(tree) {
  // Equal distances go by the order of the tips, so that a seed always gives the same tree.
  const order = new Map(tree.leafList.map((leaf, index) => [leaf, index]));
  const heap = [];
  const current = new Map();

  const comesBefore = (x, y) => x.distance < y.distance
    || (x.distance === y.distance && order.get(x.a) < order.get(y.a));
  const update = (node) => {
    const pair = closestPairAt(node, order);
    current.set(node, pair);
    if (pair) heapPush(heap, { a: pair.a, distance: pair.distance, node, pair }, comesBefore);
  };
  for (const node of tree.nodeList) if (!node.isLeaf()) update(node);

  return {
    takeClosest() {
      while (heap.length) {
        const entry = heapPop(heap, comesBefore);
        if (current.get(entry.node) === entry.pair) return entry.pair;
      }
      return null;
    },
    // `parent` lost a tip; `sibling`, another child of it, may have moved up in its place.
    updateAfterPruning(parent, sibling) {
      current.delete(parent);
      const top = sibling.parent ?? sibling;
      for (const node of new Set([top.parent, top, ...top.children, ...sibling.children])) {
        if (node && !node.isLeaf()) update(node);
      }
    }
  };
}

// As Treemmer v0.3 find_N, tips are compared only with nearby tips: the other tips below the same
// node; for a node's only tip, the only tip one level down, else the only tip one level up.
function closestPairAt(node, order) {
  let first = null;
  let second = null;
  for (const child of node.children) {
    if (!child.isLeaf()) continue;
    if (!first || branchLength(child) < branchLength(first)) {
      second = first;
      first = child;
    } else if (!second || branchLength(child) < branchLength(second)) {
      second = child;
    }
  }
  if (!first) return null;
  if (second) {
    const [a, b] = order.get(first) < order.get(second) ? [first, second] : [second, first];
    return { a, b, distance: branchLength(a) + branchLength(b) };
  }
  if (node.isRoot()) return null;

  const oneDown = [];
  for (const child of node.children) {
    for (const grandchild of child.children) if (grandchild.isLeaf()) oneDown.push(grandchild);
  }
  if (oneDown.length === 1) return pairAcross(first, oneDown[0]);

  if (node.parent.isRoot()) return null;
  const oneUp = node.parent.children.filter((child) => child.isLeaf());
  return oneUp.length === 1 ? pairAcross(oneUp[0], first, first) : null;
}

// A tip and one a level further down. Summed the same way from either side, so both see one distance.
function pairAcross(upper, lower, a = upper) {
  return {
    a,
    b: a === upper ? lower : upper,
    distance: branchLength(upper) + (branchLength(lower) + branchLength(lower.parent))
  };
}

function heapPush(heap, entry, comesBefore) {
  let index = heap.length;
  while (index > 0) {
    const up = (index - 1) >> 1;
    if (!comesBefore(entry, heap[up])) break;
    heap[index] = heap[up];
    index = up;
  }
  heap[index] = entry;
}

function heapPop(heap, comesBefore) {
  const top = heap[0];
  const entry = heap.pop();
  if (!heap.length) return top;
  let index = 0;
  for (;;) {
    let child = 2 * index + 1;
    if (child >= heap.length) break;
    if (child + 1 < heap.length && comesBefore(heap[child + 1], heap[child])) child += 1;
    if (!comesBefore(heap[child], entry)) break;
    heap[index] = heap[child];
    index = child;
  }
  heap[index] = entry;
  return top;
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

// Returns the branch length this takes out of the tree.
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
      return branchLength(leaf) + inheritedLength;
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
  return branchLength(leaf);
}

function branchLength(node) {
  return Number.isFinite(node.branchLength) ? Math.max(0, node.branchLength) : 0;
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
