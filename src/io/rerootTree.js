import { isSupportText, nodeSupport } from "./newickText.js";

// Attributes that describe the branch above a node, like its support value: BEAST's posterior and
// MrBayes's prob with its companions (prob_stddev, prob(percent), ...).
const branchAttribute = /^(support|posterior|prob([^a-z].*)?)$/i;

// The support of the branch above a node, as attributes (empty for a tip).
function branchSupport(node) {
  /** @type {Record<string, any>} */
  const fields = {};
  if (!node.children.length) return fields;
  for (const [key, value] of Object.entries(node.annotation || {})) {
    if (branchAttribute.test(key)) fields[key] = value;
  }
  const support = nodeSupport(node);
  if (support !== undefined) fields.support = support;
  return fields;
}

function setBranchSupport(node, fields) {
  // A numeric label is the support value unless there is a support attribute (nodeSupport); then
  // it is the node's name and stays.
  if (node.annotation?.support === undefined && isSupportText(node.label)) node.label = undefined;
  const kept = Object.entries(node.annotation || {}).filter(([key]) => !branchAttribute.test(key));
  node.annotation = { ...Object.fromEntries(kept), ...fields };
}

/**
 * Put the root on the branch above a node, keeping every support value on its branch. A support
 * value is stored on the node below its branch, and rerooting turns the branches between the old
 * and the new root around: there the value belongs to the node at the other end. Phylojs leaves
 * the values where they were.
 * @param {any} tree A phylojs tree, changed in place.
 * @param {any} node
 * @param {number} [prop] Where on the branch the root goes, from the node (0) to its parent (1).
 */
export function rerootTree(tree, node, prop) {
  const path = [];
  for (let current = node; current; current = current.parent) path.push(current);
  const supports = new Map(path.map((item) => [item, branchSupport(item)]));

  // The two branches below a root with two children are one branch of the unrooted tree, often
  // with the value on one side only.
  const oldRoot = tree.root;
  if (oldRoot.children.length === 2 && path.length > 1) {
    const onPath = path[path.length - 2];
    const sibling = oldRoot.children.find((child) => child !== onPath);
    const own = branchSupport(sibling);
    const other = supports.get(onPath);
    if (!Object.keys(own).length && sibling.children.length) setBranchSupport(sibling, other);
    if (!Object.keys(other).length) supports.set(onPath, own);
  }

  tree.reroot(node, prop);

  if (node.children.length) setBranchSupport(node, supports.get(node));
  for (let index = 1; index < path.length; index += 1) {
    setBranchSupport(path[index], supports.get(path[index - 1]));
  }
}
