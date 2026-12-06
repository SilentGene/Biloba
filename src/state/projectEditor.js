import { annotationsFromNewick, normalizeCladeAnnotations } from "../cladeAnnotations.js";

// Between the editor state and a project file (io/projectFile.js).

/**
 * The project for the active file: every tree of it, plus what they share.
 * @param {any} present The editor state.
 * @param {any[]} fileTabs The tabs of the active file, in order.
 * @returns {import("../io/projectFile.js").Project}
 */
export function projectFromEditor(present, fileTabs) {
  const trees = fileTabs.map((tab) => ({
    name: tab.name,
    rooted: tab.rooted === true,
    newick: tab.newick,
    cladeAnnotations: normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick))
  }));
  return {
    trees,
    activeTree: Math.max(0, fileTabs.findIndex((tab) => tab.id === present.activeTreeId)),
    collapsedNodes: present.collapsedNodes || [],
    rotatedNodes: present.rotatedNodes || [],
    settings: present.settings,
    datasets: present.datasets,
    legends: present.legends,
    notes: present.notes
  };
}

/**
 * Tabs for an opened project and the file's edits (collapsed and rotated nodes).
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
    // Shown when pointing at the tree in the list: the project file it was read from.
    source: file.path || file.name,
    fileName: file.name,
    filePath: file.path,
    fileFormat,
    newick: tree.newick,
    cladeAnnotations: tree.cladeAnnotations,
    rooted: tree.rooted,
    isDirty: false
  }));
  const activeIndex = Math.min(Math.max(0, project.activeTree || 0), tabs.length - 1);
  return {
    tabs,
    activeTreeId: tabs[activeIndex].id,
    edits: { collapsedNodes: project.collapsedNodes || [], rotatedNodes: project.rotatedNodes || [] }
  };
}
