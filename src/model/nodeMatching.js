// Match nodes of a tree before and after a structural change (reroot, prune): a tip by its name,
// an internal node by the exact set of tip names below it. Trees are { id, name, children }.
// Tip sets are compared through order-independent 64-bit hashes built bottom-up, so matching a
// whole tree is linear in its size.

function hashName(name, seed) {
  let hash = seed >>> 0;
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

// Returns Map(signature -> node id), with null for signatures shared by several nodes.
function signatures(root) {
  const tipCounts = new Map();
  const countTips = (node) => {
    if (!node.children.length) tipCounts.set(node.name, (tipCounts.get(node.name) || 0) + 1);
    node.children.forEach(countTips);
  };
  countTips(root);

  const byNodeId = new Map();
  const bySignature = new Map();
  const record = (signature, id) => {
    bySignature.set(signature, bySignature.has(signature) ? null : id);
  };
  const visit = (node) => {
    if (!node.children.length) {
      // Unnamed or repeated tip names cannot identify a tip.
      if (!node.name || tipCounts.get(node.name) > 1) {
        byNodeId.set(node.id, null);
        return null;
      }
      const value = { a: hashName(node.name, 2166136261), b: hashName(node.name, 374761393), tips: 1 };
      record(`tip:${node.name}`, node.id);
      byNodeId.set(node.id, `tip:${node.name}`);
      return value;
    }
    let a = 0;
    let b = 0;
    let tips = 0;
    let unknown = false;
    for (const child of node.children) {
      const value = visit(child);
      if (!value) {
        unknown = true;
        continue;
      }
      a = (a + value.a) >>> 0;
      b = (b + value.b) >>> 0;
      tips += value.tips;
    }
    if (unknown) {
      byNodeId.set(node.id, null);
      return null;
    }
    const signature = `set:${tips}:${a}:${b}`;
    record(signature, node.id);
    byNodeId.set(node.id, signature);
    return { a, b, tips };
  };
  visit(root);
  return { byNodeId, bySignature };
}

// Returns a function mapping an old node id to the matching new node id, or null.
/**
 * @param {import("./types.js").TreeNode} previousRoot
 * @param {import("./types.js").TreeNode} nextRoot
 * @returns {(nodeId: string) => string | null}
 */
export function createNodeMatcher(previousRoot, nextRoot) {
  const previous = signatures(previousRoot);
  const next = signatures(nextRoot);
  return (nodeId) => {
    const signature = previous.byNodeId.get(String(nodeId));
    if (!signature || previous.bySignature.get(signature) == null) return null;
    return next.bySignature.get(signature) ?? null;
  };
}
