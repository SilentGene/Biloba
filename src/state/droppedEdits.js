const kinds = [
  ["collapsed", "collapsed clade", "collapsed clades"],
  ["rotated", "rotated node", "rotated nodes"]
];

// Count the collapsed / rotated nodes a tree no longer shows after an operation that rebuilds it
// (reroot, prune). They stay in the file's list: another tree of the file may still have them.
export function countDroppedEdits(before, after) {
  const size = (value) => (value instanceof Set ? value.size : Array.isArray(value) ? value.length : 0);
  return {
    collapsed: Math.max(0, size(before.collapsedNodeIds) - size(after.collapsedNodeIds)),
    rotated: Math.max(0, size(before.rotatedNodeIds) - size(after.rotatedNodeIds))
  };
}

// A sentence telling the user what is no longer shown, or null when nothing is.
export function describeDroppedEdits(counts) {
  const present = kinds.filter(([key]) => counts[key] > 0);
  if (!present.length) return null;
  const parts = present.map(([key, one, many]) => `${counts[key]} ${counts[key] === 1 ? one : many}`);
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  const total = present.reduce((sum, [key]) => sum + counts[key], 0);
  return `${list} ${total === 1 ? "is" : "are"} not in the changed tree any more. Undo brings the tree back.`;
}
