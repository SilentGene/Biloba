import { msg } from "../i18nCore.js";
import { projectViewSettingFields } from "../io/project.js";
import { cachedNewickTree, convertTreeFileToTabs } from "../io/newick.js";
import { treeWithSaveableEdits, writeTreeDocument } from "../io/treeWriters.js";
import { symbolRulesForRange } from "../model/settings.js";
import { collectNodeLabelRange } from "../model/tree.js";
import { sameValue } from "./editorState.js";
import { openedTreeSettings } from "./openedTreeSettings.js";

// Where the tree was on the canvas is no edit.
const viewProperties = projectViewSettingFields
  .map(([, property]) => property)
  .filter((property) => !["treeX", "treeY", "treeZoom"].includes(property));

/**
 * Whether the view settings differ from those of the tree file as just opened. The branch label
 * range follows the shown tree by itself (useAutoSettings), so the range of any tree is no edit.
 * @param {any} settings
 * @param {{ newick: string }[]} trees
 */
function viewSettingsChanged(settings, trees) {
  const opened = openedTreeSettings(trees);
  const sameAs = (start) => [...viewProperties, "symbolRules"]
    .every((property) => sameValue(settings[property], start[property]));
  return !sameAs(opened) && !trees.some(({ newick }) => {
    const range = collectNodeLabelRange(cachedNewickTree(newick), opened.nodeLabelSource);
    return sameAs({
      ...opened, nodeLabelMin: range.min, nodeLabelMax: range.max, symbolRules: symbolRulesForRange(range)
    });
  });
}

/**
 * Whether a phyloXML, NeXML or phyJSON file may hold more than its tree, such as sequences, which
 * saving would drop: true unless its text is what Biloba itself writes for the tree in it.
 * @param {string | null} content null when the file could not be read.
 * @param {string} format
 */
export function mayHoldOtherData(content, format) {
  if (content === null) return true;
  try {
    const [tab] = convertTreeFileToTabs({ name: "", path: "", content }, format);
    return writeTreeDocument(format, treeWithSaveableEdits(tab.newick), tab).trim() !== content.trim();
  } catch {
    return true;
  }
}

/**
 * The parts of the active file that a tree file (Newick, Nexus, phyloXML, …) cannot hold and only a
 * Biloba project keeps, as names to show with t(). Clade names, rotations and new leaf labels are
 * written into the tree itself.
 * @param {any} present The editor state.
 * @param {{ newick: string }[]} trees The tabs of the active file.
 * @returns {string[]}
 */
export function partsLostInTreeFile(present, trees) {
  return [
    present.datasets?.length && msg("Datasets"),
    present.legends?.length && msg("Legends"),
    present.notes && msg("Notes"),
    present.collapsedNodes?.length && msg("Collapsed clades"),
    viewSettingsChanged(present.settings, trees) && msg("View settings")
  ].filter(Boolean);
}
