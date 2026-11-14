import { arrayMax, arrayMin } from "./utils/numbers.js";

// Rectangular and slanted cladogram coordinates. Leaves sit in consecutive slots (a collapsed
// clade takes three); `leafIndex` is the vertical slot position and `slantedRatio` the horizontal
// position in a unit-wide slanted tree (0 = root, 1 = leaves).
export function assignRectangular(root, slanted = false) {
  const leaves = [];
  const positions = new Map();
  let cursor = 0;

  function walk(node, depth = 0, distance = 0) {
    if (!node.children.length) {
      const span = node.collapsed ? 3 : 1;
      const leafIndex = cursor + (span - 1) / 2;
      cursor += span;
      leaves.push(node);
      positions.set(node.id, { depth, distance, leafIndex, isLeaf: true, slotSpan: span });
      return leafIndex;
    }
    const childIndexes = node.children.map((child) => walk(child, depth + 1, distance + Math.max(child.length, 0.000001)));
    const leafIndex = (arrayMin(childIndexes) + arrayMax(childIndexes)) / 2;
    positions.set(node.id, { depth, distance, leafIndex, isLeaf: false });
    return leafIndex;
  }

  walk(root);
  if (slanted) applySlantedLayout(root, positions);
  return { leaves, positions, slotCount: Math.max(cursor, 1) };
}

// Half the vertical extent a visible leaf covers: 0 for a tip, the half-width of the
// slots a collapsed clade occupies.
function leafHalfSpan(pos) {
  return (Math.max(1, pos.slotSpan || 1) - 1) / 2;
}

// The slanted cladogram draws every clade as a triangle whose outer edges all have the same
// slope: a node sits at the middle of its clade's vertical extent, and its distance from the
// leaf line is proportional to half that extent. Nested clades therefore line up along their
// parents' edges, and a collapsed clade continues the slope of the clade around it.
export function applySlantedLayout(root, positions) {
  const halfSpans = new Map();

  function measure(node) {
    const pos = positions.get(node.id);
    let low;
    let high;
    if (node.children.length) {
      const ranges = node.children.map(measure);
      low = arrayMin(ranges.map((range) => range[0]));
      high = arrayMax(ranges.map((range) => range[1]));
    } else {
      const half = leafHalfSpan(pos);
      low = pos.leafIndex - half;
      high = pos.leafIndex + half;
    }
    pos.leafIndex = (low + high) / 2;
    halfSpans.set(node.id, (high - low) / 2);
    return [low, high];
  }

  measure(root);
  const rootHalfSpan = halfSpans.get(root.id);
  for (const [id, half] of halfSpans) {
    const pos = positions.get(id);
    if (rootHalfSpan > 0) pos.slantedRatio = 1 - half / rootHalfSpan;
    else pos.slantedRatio = id === root.id ? 0 : 1;
  }
}

// Apex and the two base corners of a collapsed clade's triangle in the slanted layout: the apex
// is the collapsed node itself, the base spans its slots on the leaf line.
export function slantedCollapsedMarkerPositions(pos) {
  const half = leafHalfSpan(pos);
  return [
    pos,
    { ...pos, slantedRatio: 1, leafIndex: pos.leafIndex - half },
    { ...pos, slantedRatio: 1, leafIndex: pos.leafIndex + half }
  ];
}
