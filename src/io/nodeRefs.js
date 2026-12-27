import { buildTreeIndexes, lcaForTips } from "../model/tree.js";

// How saved files point at nodes, independent of how the tree happens to be numbered:
// - a tip by its name: ["Seamount-1"]
// - an internal node by the first and last tip below it, whose closest common ancestor it is:
//   ["Seamount-1", "ASW-3"]
// Nodes that tips cannot name (a tip whose name is empty or repeated, a node with a single child
// whose tips are the same as its child's) keep their internal id, e.g. "n-12".

/** @typedef {string[] | string} NodeRef */

/**
 * @param {import("../model/types.js").TreeNode} root The tree as parsed from its Newick text.
 */
export function createNodeRefs(root) {
  const { nodeById, parentById } = buildTreeIndexes(root);
  const nameCounts = new Map();
  (function count(node) {
    if (!node.children.length && node.name) nameCounts.set(node.name, (nameCounts.get(node.name) || 0) + 1);
    node.children.forEach(count);
  })(root);
  const uniqueName = (node) => (node.name && nameCounts.get(node.name) === 1 ? node.name : null);

  /** @type {Map<string, string[]>} */
  const refById = new Map();
  const claimed = new Set();
  // Post-order, so of a single-child chain the lowest node owns the shared tips.
  function visit(node) {
    if (!node.children.length) {
      const name = uniqueName(node);
      if (name) refById.set(node.id, [name]);
      return { first: node, last: node };
    }
    const spans = node.children.map(visit);
    const first = spans[0].first;
    const last = spans[spans.length - 1].last;
    const firstName = uniqueName(first);
    const lastName = uniqueName(last);
    if (node.children.length > 1 && firstName && lastName) {
      const key = `${firstName}\u0000${lastName}`;
      if (!claimed.has(key)) {
        claimed.add(key);
        refById.set(node.id, [firstName, lastName]);
      }
    }
    return { first, last };
  }
  visit(root);

  const tipByName = new Map();
  (function tips(node) {
    if (!node.children.length && uniqueName(node)) tipByName.set(node.name, node);
    node.children.forEach(tips);
  })(root);

  const api = {
    /**
     * @param {string} nodeId
     * @returns {NodeRef}
     */
    toRef(nodeId) {
      return refById.get(String(nodeId)) || String(nodeId);
    },
    /**
     * The node a saved reference points at in this tree, or null.
     * @param {unknown} ref
     * @returns {string | null}
     */
    fromRef(ref) {
      if (typeof ref === "string") return nodeById.has(ref) ? ref : null;
      if (!Array.isArray(ref) || !ref.length || ref.length > 2 || !ref.every((part) => typeof part === "string")) return null;
      const a = tipByName.get(ref[0]);
      const b = ref.length === 2 ? tipByName.get(ref[1]) : a;
      if (!a || !b) return null;
      if (ref.length === 1) return a.id;
      return lcaForTips(a, b, parentById)?.id || null;
    },
    /**
     * Like fromRef, but a node named by two tips only when it is the clade those tips name here:
     * the node found has the same two tips as its own first and last tip (either order). So a
     * reference made in one tree is not taken to mean a larger clade of another tree.
     * @param {unknown} ref
     * @returns {string | null}
     */
    fromRefExact(ref) {
      const id = api.fromRef(ref);
      if (!id || !Array.isArray(ref) || ref.length < 2) return id;
      const own = refById.get(id);
      if (!own || own.length !== 2) return null;
      return (own[0] === ref[0] && own[1] === ref[1]) || (own[0] === ref[1] && own[1] === ref[0]) ? id : null;
    },
    /**
     * How a dataset row names the node: a tip name, "first|last", or the internal id.
     * @param {string} nodeId
     */
    toDatasetToken(nodeId) {
      const ref = refById.get(String(nodeId));
      if (!ref || (ref.length > 1 && ref.some((part) => part.includes("|")))) return String(nodeId);
      return ref.join("|");
    }
  };
  return api;
}
