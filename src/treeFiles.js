// Each import gets its own identity, even when two files share a name or path.
export function groupTreeFiles(trees) {
  const files = new Map();
  for (const tree of trees) {
    const id = tree.fileId || tree.id;
    if (!files.has(id)) files.set(id, { id, trees: [] });
    files.get(id).trees.push(tree);
  }
  return [...files.values()];
}

export function selectedTreeForFile(file, activeTreeId, rememberedTreeId) {
  return file.trees.find((tree) => tree.id === activeTreeId)
    || file.trees.find((tree) => tree.id === rememberedTreeId)
    || file.trees[0];
}
