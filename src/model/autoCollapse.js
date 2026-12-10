// Automatic collapsing: which clades to collapse so that a tree shows fewer tips.
// A clade's depth is the longest path from its node down to one of its tips. Both modes collapse
// the largest clades whose depth is at most a threshold (a clade inside a collapsed clade is not
// listed); the root is never collapsed. Trees are walked without recursion, so ladder-like trees
// of any depth work.

/**
 * @typedef {object} CladeDepths
 * @property {import("./types.js").TreeNode[]} order Nodes in preorder (parents before children).
 * @property {Map<string, number>} depth Each internal node's clade depth.
 * @property {number} tips
 * @property {boolean} topological True when the tree has no branch lengths, so every branch
 *   counts as 1.
 */

/**
 * The clade depth of every internal node of a tree.
 * @param {import("./types.js").TreeNode | null | undefined} root
 * @returns {CladeDepths}
 */
export function cladeDepths(root) {
  /** @type {import("./types.js").TreeNode[]} */
  const order = [];
  const depth = new Map();
  if (!root) return { order, depth, tips: 0, topological: false };
  const stack = [root];
  let hasLengths = false;
  let tips = 0;
  while (stack.length) {
    const node = /** @type {import("./types.js").TreeNode} */ (stack.pop());
    order.push(node);
    if (node !== root && Number(node.length) > 0) hasLengths = true;
    if (!node.children.length) tips += 1;
    for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push(node.children[index]);
  }
  const branch = (node) => (hasLengths ? Math.max(0, Number(node.length) || 0) : 1);
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const node = order[index];
    if (!node.children.length) continue;
    let deepest = 0;
    for (const child of node.children) {
      const below = (child.children.length ? depth.get(child.id) : 0) + branch(child);
      if (below > deepest) deepest = below;
    }
    depth.set(node.id, deepest);
  }
  return { order, depth, tips, topological: !hasLengths };
}

/**
 * The largest clades whose depth is at most `maxDepth`, and how many tips and collapsed clades
 * the tree then shows.
 * @param {CladeDepths} depths
 * @param {number} maxDepth
 * @returns {{ nodeIds: Set<string>, shown: number }}
 */
export function collapseByDepth(depths, maxDepth) {
  const nodeIds = new Set();
  const { order } = depths;
  if (!order.length || !Number.isFinite(maxDepth) || maxDepth < 0) return { nodeIds, shown: depths.tips };
  const root = order[0];
  // Preorder: a node is inside a collapsed clade when its parent is collapsed or inside one.
  const hidden = new Set();
  let shown = 0;
  for (const node of order) {
    if (hidden.has(node.id)) {
      for (const child of node.children) hidden.add(child.id);
      continue;
    }
    if (!node.children.length) {
      shown += 1;
    } else if (node !== root && /** @type {number} */ (depths.depth.get(node.id)) <= maxDepth) {
      nodeIds.add(node.id);
      shown += 1;
      for (const child of node.children) hidden.add(child.id);
    }
  }
  return { nodeIds, shown };
}

/**
 * The smallest clade depth that brings the tree down to at most `target` shown tips and collapsed
 * clades, and the clades it collapses. When even collapsing every child of the root shows more,
 * that is what is returned (`shown` then exceeds `target`).
 * @param {CladeDepths} depths
 * @param {number} target
 * @returns {{ nodeIds: Set<string>, shown: number, maxDepth: number | null }}
 */
export function collapseToCount(depths, target) {
  if (!depths.order.length || !(target < depths.tips)) return { nodeIds: new Set(), shown: depths.tips, maxDepth: null };
  const root = depths.order[0];
  const thresholds = [...new Set(depths.order
    .filter((node) => node !== root && node.children.length)
    .map((node) => /** @type {number} */ (depths.depth.get(node.id))))]
    .sort((a, b) => a - b);
  if (!thresholds.length) return { nodeIds: new Set(), shown: depths.tips, maxDepth: null };
  // The shown count only falls as the threshold grows, so search for the first one that fits.
  let low = 0;
  let high = thresholds.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (collapseByDepth(depths, thresholds[middle]).shown <= target) high = middle;
    else low = middle + 1;
  }
  const maxDepth = thresholds[low];
  return { ...collapseByDepth(depths, maxDepth), maxDepth };
}
