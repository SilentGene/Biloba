import { arrayMin } from "../../utils/numbers.js";

// Which links are highlighted or selected, and where the tree starts on the left.
export function createLinkHelpers({ links, nodes, rectLeft, selectedTipId }) {
  function isHighlighted(link, highlightedIds) {
    if (!highlightedIds) return false;
    return (link.childId && highlightedIds.has(link.childId)) || (link.nodeId && highlightedIds.has(link.nodeId));
  }

  function isSelectedTipLink(link) {
    return Boolean(selectedTipId && link.childId === selectedTipId);
  }

  const treeLeftEdge = Math.min(
    arrayMin(nodes.map((node) => node.x)),
    arrayMin(links.flatMap((link) => [link.x1, link.x2])),
    rectLeft
  );

  return { isHighlighted, isSelectedTipLink, treeLeftEdge };
}
