// Styles looked up by node: node-scope styles by their node id, clade-scope styles in a list.
// Lookups return the same styles, in the same order, as scanning the whole list would, without
// scanning it for every node (rules can give thousands of tips a style each).

/**
 * @param {any[]} styles
 * @param {Map<string, any>} nodeMeta Styles of nodes not in it are left out.
 * @param {(style: any) => boolean} [keep]
 */
export function buildStyleIndex(styles, nodeMeta, keep = () => true) {
  const byNode = new Map();
  const clade = [];
  styles.forEach((style, order) => {
    if (!keep(style)) return;
    const meta = nodeMeta.get(style.nodeId);
    if (!meta) return;
    if (style.scope === "node") {
      const list = byNode.get(style.nodeId);
      if (list) list.push({ style, order });
      else byNode.set(style.nodeId, [{ style, order }]);
    } else if (style.scope === "clade") {
      clade.push({ style, order, meta });
    }
  });
  return { byNode, clade };
}

/**
 * The styles that apply to any of the node ids (node scope: the node itself; clade scope: a
 * descendant of the styled node), in list order.
 * @param {{ byNode: Map<string, any[]>, clade: any[] }} index
 * @param {(string | null | undefined)[]} nodeIds
 * @param {boolean} [withClades]
 */
export function stylesForNodes(index, nodeIds, withClades = true) {
  const found = [];
  const seen = new Set();
  nodeIds.forEach((nodeId) => {
    if (!nodeId) return;
    (index.byNode.get(nodeId) || []).forEach((entry) => {
      if (seen.has(entry.order)) return;
      seen.add(entry.order);
      found.push(entry);
    });
  });
  if (withClades) {
    index.clade.forEach((entry) => {
      if (nodeIds.some((nodeId) => nodeId && entry.meta.descendantIds.has(nodeId))) found.push(entry);
    });
  }
  if (found.length > 1) found.sort((a, b) => a.order - b.order);
  return found.map((entry) => entry.style);
}
