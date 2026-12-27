import { annotationsFromNewick, normalizeCladeAnnotations } from "../cladeAnnotations.js";
import { datasetEffects } from "../datasets/effects.js";
import { liveRuleEffects, manualStyleDatasetIds, orderStylesWithRules } from "../datasets/labelRules.js";
import { t } from "../i18nCore.js";
import { cachedNewickTree } from "../io/newick.js";
import { projectToNexus, projectToToml } from "../io/projectFile.js";
import { treeWithSaveableEdits, writeMultiTreeNexus, writeNewickWithRooting, writeTreeDocument } from "../io/treeWriters.js";
import { nodeIdsFromRefs } from "./nodeSets.js";
import { projectFromEditor } from "./projectEditor.js";

/** Formats that keep every edit; the others hold only the trees. */
export const projectFileFormats = ["toml", "biloba-nexus"];

// A tree with the edits a tree file can hold: clade names, rotations and new leaf labels.
function editedTree(tab, { datasets, rotatedNodes, settings }) {
  const tree = cachedNewickTree(tab.newick);
  const labelStyles = orderStylesWithRules(
    datasetEffects({ datasets, tree, settings }).labelStyles,
    liveRuleEffects({ datasets, tree, settings }).labelStyles,
    manualStyleDatasetIds(datasets)
  );
  const annotations = normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick));
  return {
    name: tab.name,
    phyloTree: treeWithSaveableEdits(tab.newick, labelStyles, nodeIdsFromRefs(tree, rotatedNodes), annotations),
    rooted: tab.rooted === true
  };
}

/**
 * The text of the active file, with all its trees, in one of the formats Biloba saves. Used by the
 * app's save commands and by the automation layer.
 * @param {any} present The editor state.
 * @param {any[]} fileTabs The tabs of the active file, in order.
 * @param {string} format A tab's fileFormat: "toml", "biloba-nexus", "newick", "nexus", "phyloxml", "nexml" or "phyjson".
 * @param {{ original?: string | null, viewport?: any }} [options] original: the Nexus file written
 *   over, whose other blocks are kept; viewport: see projectFromEditor.
 */
export function activeFileText(present, fileTabs, format, { original = null, viewport = null } = {}) {
  if (format === "toml") return projectToToml(projectFromEditor(present, fileTabs, viewport));
  if (format === "biloba-nexus") return projectToNexus(projectFromEditor(present, fileTabs, viewport));
  const trees = fileTabs.map((tab) => editedTree(tab, present));
  switch (format) {
    case "newick":
      return `${trees.map(({ phyloTree, rooted }) => writeNewickWithRooting(phyloTree, rooted)).join("\n")}\n`;
    case "nexus":
      return writeMultiTreeNexus(trees, original);
    case "phyloxml":
    case "nexml":
    case "phyjson":
      if (trees.length > 1) {
        throw new Error(t("this {format} file has {count} trees, and saving several trees in this format is not supported yet. Use Save As and choose Newick or Nexus to keep all of them", { format, count: trees.length }));
      }
      return writeTreeDocument(format, trees[0].phyloTree, trees[0]);
    default:
      throw new Error(t("Unsupported source format: {format}", { format: format || t("unknown") }));
  }
}
