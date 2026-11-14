import { useState } from "react";
import { projectToNexus, projectToToml } from "../../io/projectFile.js";
import { projectFromEditor } from "../../state/projectEditor.js";
import { totalTreeTabLeaves, totalTreeTabNodes } from "../../io/newick.js";
import { defaultExportFileName } from "../../io/exportFileName.js";

// Saving the active file, with all its trees, as a Biloba project (TOML or Nexus).
export function useSaveProject({
  activeTree, currentFileTrees, dispatchEditor, editorState, rememberRecentFile, setStatus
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
      setStatus("Open a tree before saving a project");
      return false;
    }
    const project = projectFromEditor(editorState.present, fileTrees());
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
      setStatus(`Saved project ${saved}`);
    }
    return Boolean(saved);
  }

  async function saveNexusProject() {
    if (!activeTree) return;
    const project = projectFromEditor(editorState.present, fileTrees());
    const saved = await withTreeSaving(activeTree.id, () => (
      window.biloba?.exportNexusProject?.(projectToNexus(project), defaultExportFileName(activeTree, "nex"))
    ));
    if (saved) {
      const savedName = markFileSaved(saved, "biloba-nexus");
      rememberRecentFile({ path: saved, name: savedName }, "biloba-nexus", fileCounts());
      setStatus(`Saved NEXUS project ${saved}`);
    }
  }

  return { saveNexusProject, saveProject, savingTreeIds, withTreeSaving };
}
