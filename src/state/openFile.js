import { summarizeDatasetMatches } from "../datasets/matchSummary.js";
import { datasetFileParts, datasetTypeColor, describeDataset } from "../datasets/parse.js";
import { readProjectNexus, readProjectToml } from "../io/projectFile.js";
import { normalizeLegends } from "../model/legends.js";
import { mergeSettings } from "../model/settings.js";
import { openedTreeSettings } from "./openedTreeSettings.js";
import { editorTabsFromProject } from "./projectEditor.js";

// What opening a file's text does to the editor state, for the app and the automation layer.

/**
 * Opens a project file as a new file.
 * @param {{ name: string, path?: string, content: string }} file
 * @param {string} format "toml" or "biloba-nexus"
 */
export function openProject(file, format) {
  const project = format === "toml" ? readProjectToml(file.content) : readProjectNexus(file.content);
  const { activeTreeId, edits, tabs } = editorTabsFromProject(project, file, format);
  const update = (present) => ({
    ...present,
    treeTabs: [...present.treeTabs, ...tabs],
    activeTreeId,
    settings: mergeSettings(project.settings),
    datasets: project.datasets,
    selectedDataset: project.datasets[0]?.id || null,
    ...edits,
    legends: normalizeLegends(project.legends || []),
    notes: project.notes || ""
  });
  return { activeTreeId, project, tabs, update };
}

/**
 * Opens the trees of one tree file as a new file.
 * @param {any[]} trees From convertTreeFileToTabs.
 */
export function openTrees(trees) {
  const fileId = crypto.randomUUID();
  const tabs = trees.map((tab) => ({ ...tab, fileId, id: crypto.randomUUID(), isDirty: false }));
  const activeTreeId = tabs.at(-1)?.id || null;
  const update = (present) => (tabs.length ? {
    ...present,
    treeTabs: [...present.treeTabs, ...tabs],
    activeTreeId,
    settings: openedTreeSettings(tabs),
    datasets: [],
    selectedDataset: null,
    collapsedNodes: [],
    rotatedNodes: [],
    legends: [],
    notes: ""
  } : present);
  return { activeTreeId, tabs, update };
}

/**
 * The datasets of a dataset file (one per [[dataset.<type>]] table), matched to a tree.
 * @param {string} text
 * @param {{ name: string, tree: any, count: number }} options name: for datasets without one;
 *   count: how many datasets the file they go to has, for their colors.
 * @returns {{ dataset: any, match: ReturnType<typeof summarizeDatasetMatches> }[]}
 */
export function datasetsFromText(text, { name, tree, count }) {
  return datasetFileParts(text).map((part, index) => {
    /** @type {any} */
    const dataset = { id: crypto.randomUUID(), name, enabled: true, sourceContent: part.source, ...describeDataset(part.parseText) };
    dataset.color = dataset.color || datasetTypeColor(dataset.type, count + index);
    const match = summarizeDatasetMatches(dataset, tree);
    Object.assign(dataset, { matched: match.matched, skipped: match.unmatched, unmatchedRows: match.unmatchedRows });
    return { dataset, match };
  });
}
