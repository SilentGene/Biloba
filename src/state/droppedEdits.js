const kinds = [
  ["collapsed", "collapsed clade", "collapsed clades"],
  ["rotated", "rotated node", "rotated nodes"],
  ["coloredRanges", "colored range", "colored ranges"],
  ["branchStyles", "branch style", "branch styles"],
  ["labelStyles", "label style or rename", "label styles or renames"],
  ["nodeStyles", "node style", "node styles"]
];

// Count what an operation that rebuilds the tree (reroot, prune) could not keep.
export function countDroppedEdits(before, after) {
  const size = (value) => (value instanceof Set ? value.size : Array.isArray(value) ? value.length : 0);
  return {
    collapsed: Math.max(0, size(before.collapsedNodeIds) - size(after.collapsedNodeIds)),
    rotated: Math.max(0, size(before.rotatedNodeIds) - size(after.rotatedNodeIds)),
    coloredRanges: Math.max(0, size(before.coloredRanges) - size(after.coloredRanges)),
    branchStyles: Math.max(0, size(before.branchStyles) - size(after.branchStyles)),
    labelStyles: Math.max(0, size(before.labelStyles) - size(after.labelStyles)),
    nodeStyles: Math.max(0, size(before.nodeStyles) - size(after.nodeStyles))
  };
}

// A sentence telling the user what was removed, or null when nothing was.
export function describeDroppedEdits(counts) {
  const present = kinds.filter(([key]) => counts[key] > 0);
  if (!present.length) return null;
  const parts = present.map(([key, one, many]) => `${counts[key]} ${counts[key] === 1 ? one : many}`);
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  const total = present.reduce((sum, [key]) => sum + counts[key], 0);
  return `${list} could not be carried over to the changed tree and ${total === 1 ? "was" : "were"} removed. Undo brings ${total === 1 ? "it" : "them"} back.`;
}
