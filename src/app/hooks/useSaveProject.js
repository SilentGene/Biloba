import { useState } from "react";
import { projectToNexus, projectToToml } from "../../io/projectFile.js";
import { projectFromEditor } from "../../state/projectEditor.js";
import { totalTreeTabLeaves, totalTreeTabNodes } from "../../io/newick.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import { t } from "../../i18nCore.js";

// Saving the active file, with all its trees, as a Biloba project (TOML or Nexus).
// The project with the tree's position on the canvas, as shown now, in its view settings.
function withTreePosition(project, viewport) {
  if (!viewport) return project;
  const round = (value, digits) => Number(value.toFixed(digits));
  return {
    ...project,
    settings: {
      ...project.settings,
      treeX: round(viewport.x, 1),
      treeY: round(viewport.y, 1),
      treeZoom: round(viewport.scale, 4)
    }
  };
}

export function useSaveProject({
  activeTree, canvasViewportStore, currentFileTrees, dispatchEditor, editorState, rememberRecentFile, setStatus
}) {
  const [savingTreeIds, setSavingTreeIds] = useState(() => new Set());

  async function withTreeSaving(treeId, operation) {
    const minimumSpinMs = 700;
    const startedAt = performance.now();
    setSavingTreeIds((ids) => new Set(ids).add(treeId));
    try {
      return await operation();
    } finally {
      const remaining = minimumSpinMs - (performance.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining));
      setSavingTreeIds((ids) => {
        const next = new Set(ids);
        next.delete(treeId);
        return next;
      });
    }
  }

  const fileTrees = () => (currentFileTrees.length ? currentFileTrees : [activeTree]);

  // After saving, every tree of the file belongs to the saved project.
  function markFileSaved(saved, fileFormat) {
    const savedName = saved.split(/[\\/]/).pop() || saved;
    for (const tab of fileTrees()) {
      dispatchEditor({
        type: "sync-tree-file",
        treeId: tab.id,
        file: { fileName: savedName, filePath: saved, fileFormat },
        markSaved: true
      });
    }
    return savedName;
  }

  function fileCounts() {
    return { nodeCount: totalTreeTabNodes(fileTrees()), leafCount: totalTreeTabLeaves(fileTrees()) };
  }

  async function saveProject(forceSaveAs = false) {
    if (!activeTree) {
      setStatus(t("Open a tree before saving a project"));
      return false;
    }
    const project = withTreePosition(projectFromEditor(editorState.present, fileTrees()), canvasViewportStore?.get());
    const existingProjectPath = activeTree.fileFormat === "toml" ? activeTree.filePath : null;
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.saveProject(
        projectToToml(project),
        forceSaveAs ? null : existingProjectPath,
        defaultExportFileName(activeTree, "toml")
      )
    ));
    if (saved) {
      const savedName = markFileSaved(saved, "toml");
      rememberRecentFile({ path: saved, name: savedName }, "toml", fileCounts());
      setStatus(t("Saved project {saved}", { saved }));
    }
    return Boolean(saved);
  }

  // Saving to a chosen file in the user's GitHub repository (from the GitHub dialog).
  // Errors are thrown to the dialog. Later Ctrl+S saves back to the same file.
  async function saveProjectToGitHub(fullPath, overwrite) {
    if (!activeTree) return false;
    const project = withTreePosition(projectFromEditor(editorState.present, fileTrees()), canvasViewportStore?.get());
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.github?.writeFile(fullPath, projectToToml(project), { overwrite })
    ));
    if (saved) {
      const savedName = markFileSaved(saved, "toml");
      rememberRecentFile({ path: saved, name: savedName }, "toml", fileCounts());
      setStatus(t("Saved project {saved}", { saved }));
    }
    return Boolean(saved);
  }

  async function saveNexusProject() {
    if (!activeTree) return;
    const project = withTreePosition(projectFromEditor(editorState.present, fileTrees()), canvasViewportStore?.get());
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.exportNexusProject?.(projectToNexus(project), defaultExportFileName(activeTree, "nex"))
    ));
    if (saved) {
      const savedName = markFileSaved(saved, "biloba-nexus");
      rememberRecentFile({ path: saved, name: savedName }, "biloba-nexus", fileCounts());
      setStatus(t("Saved NEXUS project {saved}", { saved }));
    }
  }

  return { saveNexusProject, saveProject, saveProjectToGitHub, savingTreeIds, withTreeSaving };
}
