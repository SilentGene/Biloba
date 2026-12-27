import { useState } from "react";
import { projectToNexus, projectToToml } from "../../io/projectFile.js";
import { projectFromEditor } from "../../state/projectEditor.js";
import { totalTreeTabLeaves, totalTreeTabNodes } from "../../io/newick.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import { t } from "../../i18nCore.js";
import { errorText } from "../../utils/errorText.js";

// Saving the active file, with all its trees, as a Biloba project (TOML or Nexus).
export function useSaveProject({
  activeTree, canvasViewportStore, currentFileTrees, dispatchEditor, editorState, rememberRecentFile, setStatus, showCanvasError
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

  // After saving, every tree of the file belongs to the saved file, which goes to the recent ones.
  function markFileSaved(saved, fileFormat) {
    const savedName = saved.split(/[\\/]/).pop() || saved;
    const trees = fileTrees();
    for (const tab of trees) {
      dispatchEditor({
        type: "sync-tree-file",
        treeId: tab.id,
        file: { fileName: savedName, filePath: saved, fileFormat },
        markSaved: true,
        savedPresent: editorState.present
      });
    }
    rememberRecentFile({ path: saved, name: savedName }, fileFormat, { nodeCount: totalTreeTabNodes(trees), leafCount: totalTreeTabLeaves(trees) });
  }

  async function saveProject(forceSaveAs = false) {
    if (!activeTree) {
      setStatus(t("Open a tree before saving a project"));
      return false;
    }
    const project = projectFromEditor(editorState.present, fileTrees(), canvasViewportStore?.get());
    const existingProjectPath = activeTree.fileFormat === "toml" ? activeTree.filePath : null;
    let saved;
    try {
      saved = await withTreeSaving(activeTree.id, () => (
        window.biloba?.saveProject(
          projectToToml(project),
          forceSaveAs ? null : existingProjectPath,
          defaultExportFileName(activeTree, "toml")
        )
      ));
    } catch (error) {
      showCanvasError(t("Could not save file: {message}", { message: errorText(error) }));
      return false;
    }
    if (saved) {
      markFileSaved(saved, "toml");
      setStatus(t("Saved project {saved}", { saved }));
    }
    return Boolean(saved);
  }

  // Saving to a chosen file in the user's GitHub repository (from the GitHub dialog).
  // Errors are thrown to the dialog. Later Ctrl+S saves back to the same file.
  async function saveProjectToGitHub(fullPath, overwrite) {
    if (!activeTree) return false;
    const project = projectFromEditor(editorState.present, fileTrees(), canvasViewportStore?.get());
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.github?.writeFile(fullPath, projectToToml(project), { overwrite })
    ));
    if (saved) {
      markFileSaved(saved, "toml");
      setStatus(t("Saved project {saved}", { saved }));
    }
    return Boolean(saved);
  }

  async function saveNexusProject() {
    if (!activeTree) return;
    const project = projectFromEditor(editorState.present, fileTrees(), canvasViewportStore?.get());
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.exportNexusProject?.(projectToNexus(project), defaultExportFileName(activeTree, "nex"))
    ));
    if (saved) {
      markFileSaved(saved, "biloba-nexus");
      setStatus(t("Saved NEXUS project {saved}", { saved }));
    }
  }

  return { markFileSaved, saveNexusProject, saveProject, saveProjectToGitHub, savingTreeIds, withTreeSaving };
}
