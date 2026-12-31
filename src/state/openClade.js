import { annotationsFromNewick, newickWithCladeNames } from "../cladeAnnotations.js";
import { remapDatasetNodeIds } from "../datasets/effects.js";
import { cachedNewickTree, cladeNewickAtNodeId } from "../io/newick.js";
import { createNodeRefs } from "../io/nodeRefs.js";
import { isTimeTree, timeScale, timeTreeInfo } from "../model/timeTree.js";
import { buildTreeIndexes } from "../model/tree.js";
import { refsAfterRebuild } from "./nodeSets.js";

// The time settings that give the clade's nodes the times they have in the whole tree, whose root
// is older and whose youngest tip may be younger.
function cladeTimeSettings(settings, tree, clade, nodeId) {
  const info = timeTreeInfo(tree);
  const { height } = timeTreeInfo(clade);
  if (!isTimeTree(info, settings.branchLengthsAreTime) || !(height > 0)) return {};
  const youngestTipAge = info.ages.get(nodeId) - height;
  return {
    ...(settings.timeRootAge ? { timeRootAge: settings.timeRootAge * height / info.height } : {}),
    // Less is rounding of the summed branch lengths.
    ...(youngestTipAge > info.height * 1e-6 ? { timeOffset: timeScale(info, settings).value(youngestTipAge) } : {})
  };
}

/**
 * Opens the clade below a node of the active tree as a new, unsaved file with the active file's
 * view settings, datasets and legends. The active file is not changed.
 * @param {any} present The editor state.
 * @param {string} nodeId
 * @returns {{ activeTreeId: string, name: string, update: (present: any) => any }}
 */
export function openClade(present, nodeId) {
  const tab = present.treeTabs.find((item) => item.id === present.activeTreeId);
  const tree = cachedNewickTree(tab.newick);
  // The clade names are written into the text, so the new tab reads them from there.
  const newick = cladeNewickAtNodeId(newickWithCladeNames(tab.newick, tab.cladeAnnotations), nodeId);
  const clade = cachedNewickTree(newick);

  // Both list the same nodes in the same order, also where tip names are missing or repeated.
  const oldIds = buildTreeIndexes(tree).nodeById;
  const cladeIds = [...buildTreeIndexes(clade).nodeById.keys()];
  const newIdByOld = new Map([...buildTreeIndexes(oldIds.get(nodeId)).nodeById.keys()].map((id, index) => [id, cladeIds[index]]));
  const match = (id) => newIdByOld.get(id) ?? null;
  const nodeRefs = createNodeRefs(clade);
  const cladeRefs = (refs) => refsAfterRebuild(refs, match).filter((ref) => nodeRefs.fromRefExact(ref));

  // Not clade.name, which may be a support value.
  const name = annotationsFromNewick(newick).find((item) => item.nodeId === clade.id)?.text || `${tab.name} clade`;
  const id = crypto.randomUUID();
  const fields = {
    activeTreeId: id,
    settings: {
      ...present.settings,
      ...cladeTimeSettings(present.settings, tree, clade, nodeId),
      treeX: null, treeY: null, treeZoom: null
    },
    datasets: remapDatasetNodeIds(present.datasets, match, new Set(oldIds.keys())).datasets,
    // The clade itself is shown open, also when it was collapsed.
    collapsedNodes: cladeRefs(present.collapsedNodes).filter((ref) => nodeRefs.fromRefExact(ref) !== clade.id),
    rotatedNodes: cladeRefs(present.rotatedNodes),
    // Notes are about the whole tree.
    notes: ""
  };
  // Marked as changed, so closing it asks before the unsaved tree is lost.
  const cladeTab = { id, fileId: crypto.randomUUID(), name, source: `${tab.source || tab.name} (clade)`, newick, rooted: true, isDirty: true };
  return { activeTreeId: id, name, update: (current) => ({ ...current, treeTabs: [...current.treeTabs, cladeTab], ...fields }) };
}
