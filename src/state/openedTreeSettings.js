import { cachedNewickTree } from "../io/newick.js";
import { createDefaultSettings } from "../model/settings.js";
import { timeTreeInfo } from "../model/timeTree.js";

// View settings of a tree file just opened (not a project, which brings its own): the defaults,
// with the time axis and node bars shown when one of its trees has node age intervals (MCMCTree,
// BEAST).
/** @param {{ newick: string }[]} tabs */
export function openedTreeSettings(tabs) {
  const settings = createDefaultSettings();
  const dated = tabs.some((tab) => {
    try {
      return timeTreeInfo(cachedNewickTree(tab.newick)).reason === "intervals";
    } catch {
      return false;
    }
  });
  return dated ? { ...settings, showTimeAxis: true, showNodeBars: true } : settings;
}
