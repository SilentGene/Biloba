import { annotationsFromNewick, normalizeCladeAnnotations } from "../cladeAnnotations.js";
import { treeEditorFor, treeFields } from "../fileEditorState.js";

// Between the editor state and a project file (io/projectFile.js).

/**
 * The project for the active file: every tree of it with its own edits, plus what they share.
 * @param {any} present The editor state.
 * @param {any[]} fileTabs The tabs of the active file, in order.
 * @returns {import("../io/projectFile.js").Project}
 */
export function projectFromEditor(present, fileTabs) {
  const trees = fileTabs.map((tab) => ({
    name: tab.name,
    source: tab.source,
    rooted: tab.rooted === true,
    newick: tab.newick,
    ...treeEditorFor(present, tab.id),
    cladeAnnotations: normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick))
  }));
  return {
    trees,
    activeTree: Math.max(0, fileTabs.findIndex((tab) => tab.id === present.activeTreeId)),
    settings: present.settings,
    datasets: present.datasets,
    legends: present.legends,
    notes: present.notes
  };
}

/**
 * Tabs for an opened project, the edits of the tree shown first, and those of the others.
 * @param {import("../io/projectFile.js").Project} project
 * @param {{ name: string, path?: string }} file
 * @param {string} fileFormat
 */
export function editorTabsFromProject(project, file, fileFormat) {
  const fileId = crypto.randomUUID();
  const tabs = project.trees.map((tree) => ({
    id: crypto.randomUUID(),
    fileId,
    name: tree.name,
    source: tree.source,
    fileName: file.name,
    filePath: file.path,
    fileFormat,
    newick: tree.newick,
    cladeAnnotations: tree.cladeAnnotations,
    rooted: tree.rooted,
    isDirty: false
  }));
  const editorOf = (tree) => Object.fromEntries(treeFields.map((field) => [field, tree[field]]));
  const activeIndex = Math.min(Math.max(0, project.activeTree || 0), tabs.length - 1);
  return {
    tabs,
    activeTreeId: tabs[activeIndex].id,
    activeEditor: editorOf(project.trees[activeIndex]),
    treeEditorStates: Object.fromEntries(tabs
      .map((tab, index) => [tab.id, editorOf(project.trees[index])])
      .filter((_, index) => index !== activeIndex))
  };
}
