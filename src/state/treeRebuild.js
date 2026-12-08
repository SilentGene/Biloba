import { annotationsFromNewick, remapCladeAnnotations } from "../cladeAnnotations.js";
import { remapDatasetNodeIds } from "../datasets/effects.js";
import { cachedNewickTree, inferNewickRooted } from "../io/newick.js";
import { createNodeMatcher } from "../model/nodeMatching.js";
import { buildTreeIndexes } from "../model/tree.js";
import { countDroppedEdits, describeDroppedEdits } from "./droppedEdits.js";
import { nodeIdsFromRefs, refsAfterRebuild } from "./nodeSets.js";

/**
 * What replacing the active tree's structure (reroot, prune) does. Edits that point at nodes are
 * kept only where they can be matched to the new tree. Datasets naming nodes by tips are matched to
 * the new tree as it is shown; rows naming nodes by id ("n-12") are changed to the new ids, which
 * the caller confirms first (datasetChanges lists them).
 * @param {{ newick: string, collapsedNodes: any[], rotatedNodes: any[], datasets: any[] }} current
 *   The active tree's Newick and the active file's edits.
 * @param {string} nextNewick
 * @param {{ source?: string, rooted?: boolean }} [options] source: the tab's new source label.
 * @returns {{
 *   datasetChanges: { name: string, changed: number, removed: number }[],
 *   dropped: string | null,
 *   droppedCounts: { collapsed: number, rotated: number },
 *   update: (present: any) => any
 * }} dropped: a sentence about collapsed / rotated nodes no longer shown (null when none).
 */
export function planTreeRebuild(current, nextNewick, options = {}) {
  const previousNewick = current.newick;
  // Node numbers change when the tree is rebuilt; follow each node by its tips instead.
  /** @type {(id: string) => string | null} */
  let match = () => null;
  try {
    match = createNodeMatcher(cachedNewickTree(previousNewick), cachedNewickTree(nextNewick));
  } catch (error) {
    console.error("Could not match nodes after changing the tree", error);
  }
  // Collapsed and rotated nodes are named by tips and follow the tree as they are; only those
  // named by node id are changed. They are kept even when this tree no longer has the node
  // (another tree of the file may), but the user is told what is no longer shown.
  const nextNodeEdits = {
    collapsedNodes: refsAfterRebuild(current.collapsedNodes, match),
    rotatedNodes: refsAfterRebuild(current.rotatedNodes, match)
  };
  let shownBefore = { collapsedNodeIds: new Set(), rotatedNodeIds: new Set() };
  let oldNodeIds = new Set();
  try {
    const previousTree = cachedNewickTree(previousNewick);
    shownBefore = {
      collapsedNodeIds: nodeIdsFromRefs(previousTree, current.collapsedNodes),
      rotatedNodeIds: nodeIdsFromRefs(previousTree, current.rotatedNodes)
    };
    oldNodeIds = new Set(buildTreeIndexes(previousTree).nodeById.keys());
  } catch (error) {
    console.error("Could not read the tree before the change", error);
  }
  let shownAfter = { collapsedNodeIds: new Set(), rotatedNodeIds: new Set() };
  try {
    const nextTree = cachedNewickTree(nextNewick);
    shownAfter = {
      collapsedNodeIds: nodeIdsFromRefs(nextTree, nextNodeEdits.collapsedNodes),
      rotatedNodeIds: nodeIdsFromRefs(nextTree, nextNodeEdits.rotatedNodes)
    };
  } catch (error) {
    console.error("Could not read the changed tree", error);
  }
  const droppedCounts = countDroppedEdits(shownBefore, shownAfter);
  return {
    datasetChanges: remapDatasetNodeIds(current.datasets, match, oldNodeIds).changes,
    dropped: describeDroppedEdits(droppedCounts),
    droppedCounts,
    update: (present) => ({
      ...present,
      datasets: remapDatasetNodeIds(present.datasets, match, oldNodeIds).datasets,
      treeTabs: present.treeTabs.map((tab) => (
        tab.id === present.activeTreeId
          ? {
              ...tab,
              cladeAnnotations: remapCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(previousNewick), previousNewick, nextNewick),
              newick: nextNewick,
              ...(options.source !== undefined ? { source: options.source } : {}),
              rooted: options.rooted ?? tab.rooted ?? inferNewickRooted(nextNewick)
            }
          : tab
      )),
      ...nextNodeEdits
    })
  };
}
