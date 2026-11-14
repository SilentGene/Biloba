// Default file name offered when exporting or saving as another format: the opened file's name plus the
// export extension ("tree.nwk" -> "tree.nwk.svg"). A name that already ends
// with that extension is kept as it is ("figure.svg" stays "figure.svg").

const extensionAliases = {
  jpg: ["jpg", "jpeg"],
  jpeg: ["jpg", "jpeg"],
  nwk: ["nwk", "newick", "tree", "treefile"],
  nex: ["nex", "nexus"]
};

/**
 * @param {{ fileName?: string, filePath?: string, name?: string } | null | undefined} tree
 * @param {string} extension export extension without the dot, e.g. "svg"
 * @returns {string}
 */
export function defaultExportFileName(tree, extension) {
  const ext = String(extension || "").replace(/^\./, "").toLowerCase();
  const fromPath = String(tree?.filePath || "").split(/[\\/]/).pop();
  const base = String(tree?.fileName || fromPath || tree?.name || "").trim() || "biloba-export";
  const accepted = extensionAliases[ext] || [ext];
  const lower = base.toLowerCase();
  if (accepted.some((candidate) => lower.endsWith(`.${candidate}`))) return base;
  return `${base}.${ext}`;
}
