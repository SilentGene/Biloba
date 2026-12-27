import { useState } from "react";
import { activeFileText, projectFileFormats } from "../../state/fileText.js";
import { mayHoldOtherData, partsLostInTreeFile } from "../../state/unsavedParts.js";
import { importFormats } from "../../io/formats.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import { msg, t } from "../../i18nCore.js";
import { errorText } from "../../utils/errorText.js";

const formatLabel = (format) => importFormats.find(({ id }) => id === format)?.label || format;

function savedText(format, count, saved) {
  if (format === "toml") return t("Saved project {saved}", { saved });
  if (format === "biloba-nexus") return t("Saved NEXUS project {saved}", { saved });
  return count > 1
    ? t("Saved {count} trees as {format}: {saved}", { count, format: formatLabel(format), saved })
    : t("Saved as {format}: {saved}", { format: formatLabel(format), saved });
}

// Saving the active file in its own format (Ctrl+S) or as Newick, and Save As.
export function useSaveFile({
  activeTree, canvasViewportStore, currentFileTrees, dispatchEditor, editorState, markFileSaved,
  openGitHubDialog, saveNexusProject, saveProject, setOpenMenu, setStatus, showCanvasError, withTreeSaving
}) {
  // The open question of LossySaveDialog: { format, fileName, lost, resolve }.
  const [lossySave, setLossySave] = useState(null);

  // A file can hold several trees: all of them are written, each with its own edits.
  const fileTrees = currentFileTrees.length ? currentFileTrees : [activeTree].filter(Boolean);

  // "tree": save the tree alone, "project": save a project instead, null: cancel.
  function answerLossySave(answer) {
    setLossySave(null);
    lossySave?.resolve(answer);
  }

  // Writes a tree file, asking first if it cannot hold everything; the user can save a project
  // instead, or cancel. Resolves to whether something was saved.
  async function writeTreeFileAfterAsking(format, lost, write) {
    if (lost.length) {
      const answer = await new Promise((resolve) => {
        setLossySave({ format: formatLabel(format), fileName: activeTree.fileName || activeTree.name, lost, resolve });
      });
      if (answer === "project") return saveProject(true);
      if (answer !== "tree") return false;
    }
    return write();
  }

  async function saveNewick() {
    if (!activeTree || lossySave) return;
    const { present } = editorState;
    const content = activeFileText(present, fileTrees, "newick");
    await writeTreeFileAfterAsking("newick", partsLostInTreeFile(present, fileTrees), async () => {
      const saved = await withTreeSaving(activeTree.id, () => window.biloba?.exportNewick(content, defaultExportFileName(activeTree, "nwk")));
      if (!saved) return false;
      markFileSaved(saved, "newick");
      setStatus(savedText("newick", fileTrees.length, saved));
      return true;
    });
  }

  async function saveAs(format) {
    setOpenMenu(null);
    if (format === "toml") {
      await saveProject(true);
      return;
    }
    try {
      if (format === "nwk") await saveNewick();
      if (format === "biloba-nexus") await saveNexusProject();
    } catch (error) {
      showCanvasError(t("Could not save file: {message}", { message: errorText(error) }));
    }
    if (format === "github") openGitHubDialog("save");
  }

  async function saveCurrentFile() {
    // Ctrl+S again while the question is open.
    if (lossySave) return false;
    if (!activeTree?.filePath) {
      setStatus(t("This tree has no original file path; use Save As instead"));
      return false;
    }
    try {
      const format = activeTree.fileFormat;
      // These formats may hold data besides the trees, which is not kept in the editor.
      let original = null;
      if (["nexus", "phyloxml", "nexml", "phyjson"].includes(format)) {
        try {
          original = await window.biloba.readCurrentText(activeTree.filePath);
        } catch {
          // Moved, deleted or not readable here: the question below names what may be lost.
        }
      }
      const { present } = editorState;
      const content = activeFileText(present, fileTrees, format, { original, viewport: canvasViewportStore?.get() });
      const lost = projectFileFormats.includes(format) ? [] : partsLostInTreeFile(present, fileTrees);
      // The other blocks of a Nexus file that could be read are kept.
      if (format === "nexus" ? original === null : ["phyloxml", "nexml", "phyjson"].includes(format) && mayHoldOtherData(original, format)) {
        lost.push(msg("Other data the file may hold, such as sequences"));
      }
      return await writeTreeFileAfterAsking(format, lost, async () => {
        const saved = await withTreeSaving(activeTree.id, () => (
          window.biloba?.writeTextFile?.(activeTree.filePath, content)
        ));
        if (!saved) return false;
        // In the web version the user may have picked another file.
        const file = saved === activeTree.filePath ? {} : { fileName: saved, filePath: saved };
        for (const tab of fileTrees) {
          dispatchEditor({ type: "sync-tree-file", treeId: tab.id, file, markSaved: true, savedPresent: present });
        }
        setStatus(savedText(format, fileTrees.length, saved));
        return true;
      });
    } catch (error) {
      showCanvasError(t("Could not save file: {message}", { message: errorText(error) }));
      return false;
    }
  }

  return { answerLossySave, lossySave, saveAs, saveCurrentFile };
}
