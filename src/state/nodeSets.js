import { createNodeRefs } from "../io/nodeRefs.js";
import { sameValue } from "./editorState.js";

// Collapsed and rotated nodes are kept per file as node references (io/nodeRefs.js: a tip by its
// name, an internal node by its first and last tip), so they apply to every tree of the file and
// survive rerooting. A reference counts in a tree only where that tree has the same clade
// (fromRefExact), never a larger one around the two tips. These turn such a list into the node ids
// of one tree and edits back into it.

/**
 * The ids of the nodes a list of references names in this tree (references naming no clade of it are left out).
 * @param {any} tree The parsed tree (shared; not changed).
 * @param {import("../io/nodeRefs.js").NodeRef[]} refs
 * @returns {Set<string>}
 */
export function nodeIdsFromRefs(tree, refs) {
  if (!tree || !refs?.length) return new Set();
  const nodeRefs = createNodeRefs(tree);
  return new Set(refs.map((ref) => nodeRefs.fromRefExact(ref)).filter(Boolean));
}

/**
 * The list of references after the ids shown for this tree changed from `before` to `after`:
 * references of removed nodes are dropped, added nodes are appended; references this tree does
 * not show (nodes of other trees of the file) are kept as they are.
 * @param {any} tree
 * @param {import("../io/nodeRefs.js").NodeRef[]} refs
 * @param {Set<string>} before
 * @param {Set<string>} after
 */
export function refsWithIdChanges(tree, refs = [], before, after) {
  if (!tree) return refs;
  const nodeRefs = createNodeRefs(tree);
  const removed = new Set([...before].filter((id) => !after.has(id)));
  const added = [...after].filter((id) => !before.has(id));
  if (!removed.size && !added.length) return refs;
  const kept = refs.filter((ref) => !removed.has(nodeRefs.fromRefExact(ref)));
  const addedRefs = added
    .map((id) => nodeRefs.toRef(id))
    .filter((ref) => !kept.some((item) => sameValue(item, ref)));
  return [...kept, ...addedRefs];
}

/**
 * The references after a tree was rebuilt (rerooting, pruning): those naming a node by its id
 * ("n-12") get the id of the matching node of the new tree, or are dropped when it is gone.
 * References by tips stay as they are.
 * @param {import("../io/nodeRefs.js").NodeRef[]} refs
 * @param {(id: string) => string | null} match
 */
export function refsAfterRebuild(refs = [], match) {
  /** @type {import("../io/nodeRefs.js").NodeRef[]} */
  const next = [];
  for (const ref of refs) {
    const mapped = typeof ref === "string" ? match(ref) : ref;
    if (mapped) next.push(mapped);
  }
  return next;
}
