import { writeNewickTree } from "../../io/newickText.js";
import { annotationsFromNewick, normalizeCladeAnnotations } from "../../cladeAnnotations.js";
import { projectToNexus, projectToToml } from "../../io/projectFile.js";
import { projectFromEditor } from "../../state/projectEditor.js";
import { nodeIdsFromRefs } from "../../state/nodeSets.js";
import { cachedNewickTree } from "../../io/newick.js";
import { datasetEffects } from "../../datasets/effects.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import {
  treeToNeXml,
  treeToPhyJson,
  treeToPhyloXml,
  treeWithSaveableEdits,
  writeMultiTreeNexus
} from "../../io/treeWriters.js";

// Saving the active file in its own format (Ctrl+S) or as Newick, and Save As.
export function useSaveFile({
  activeTree, cladeAnnotations, currentFileTrees, dispatchEditor, editorState, effectiveLabelStyles, newick,
  rememberRecentFile, rotatedNodeIds, saveNexusProject, saveProject, setOpenMenu, setStatus,
  showCanvasError, treeStats, withTreeSaving, openGitHubDialog
}) {
  async function saveNewick() {
    if (!activeTree) return;
    const structuralNewick = writeNewickTree(treeWithSaveableEdits(newick, effectiveLabelStyles, rotatedNodeIds, cladeAnnotations));
    const saved = await withTreeSaving(activeTree.id, () => window.biloba?.exportNewick(structuralNewick, defaultExportFileName(activeTree, "nwk")));
    if (saved) {
      const savedName = saved.split(/[\\/]/).pop() || saved;
      dispatchEditor({
        type: "sync-tree-file",
        treeId: activeTree.id,
        file: { fileName: savedName, filePath: saved, fileFormat: "newick" },
        markSaved: true
      });
      rememberRecentFile({ path: saved, name: savedName }, "newick", { nodeCount: treeStats.rows.length, leafCount: treeStats.leaves });
      setStatus(`Saved NWK ${saved}`);
    }
  }

  async function saveAs(format) {
    setOpenMenu(null);
    if (format === "toml") {
      await saveProject(true);
      return;
    }
    if (format === "nwk") {
      await saveNewick();
      return;
    }
    if (format === "biloba-nexus") {
      await saveNexusProject();
      return;
    }
    if (format === "github") openGitHubDialog("save");
  }

  async function saveCurrentFile() {
    if (!activeTree?.filePath) {
      setStatus("This tree has no original file path; use Save As instead");
      return false;
    }
    try {
      const phyloTree = treeWithSaveableEdits(newick, effectiveLabelStyles, rotatedNodeIds, cladeAnnotations);
      const structuralNewick = writeNewickTree(phyloTree);
      // A file can hold several trees: write all of them, each with its own edits.
      const fileTrees = currentFileTrees.length ? currentFileTrees : [activeTree];
      const editedFileTrees = fileTrees.map((tab) => {
        if (tab.id === activeTree.id) return { name: tab.name, phyloTree };
        const annotations = normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick));
        // New leaf labels from the file's datasets and its rotated nodes, matched to this tree.
        const tree = cachedNewickTree(tab.newick);
        const { labelStyles } = datasetEffects({ datasets: editorState.present.datasets, tree });
        const rotated = nodeIdsFromRefs(tree, editorState.present.rotatedNodes);
        return { name: tab.name, phyloTree: treeWithSaveableEdits(tab.newick, labelStyles, rotated, annotations) };
      });
      const isMultiTree = editedFileTrees.length > 1;
      if (isMultiTree && !["newick", "nexus", "toml", "biloba-nexus"].includes(activeTree.fileFormat)) {
        throw new Error(`this ${activeTree.fileFormat} file has ${editedFileTrees.length} trees, and saving several trees in this format is not supported yet. Use Save As and choose Newick or Nexus to keep all of them`);
      }
      let content;
      switch (activeTree.fileFormat) {
        case "toml":
          content = projectToToml(projectFromEditor(editorState.present, fileTrees));
          break;
        case "biloba-nexus":
          content = projectToNexus(projectFromEditor(editorState.present, fileTrees));
          break;
        case "nexus":
          content = writeMultiTreeNexus(editedFileTrees);
          break;
        case "phyloxml":
          content = treeToPhyloXml(phyloTree);
          break;
        case "nexml":
          content = treeToNeXml(phyloTree);
          break;
        case "phyjson":
          content = treeToPhyJson(phyloTree);
          break;
        case "newick":
          content = isMultiTree
            ? editedFileTrees.map(({ phyloTree: tree }) => writeNewickTree(tree)).join("\n")
            : structuralNewick;
          break;
        default:
          throw new Error(`Unsupported source format: ${activeTree.fileFormat || "unknown"}`);
      }
      const saved = await withTreeSaving(activeTree.id, () => (
        window.biloba?.writeTextFile?.(activeTree.filePath, content)
      ));
      if (saved) {
        for (const tab of fileTrees) {
          dispatchEditor({ type: "sync-tree-file", treeId: tab.id, file: {}, markSaved: true });
        }
        setStatus(isMultiTree
          ? `Saved ${editedFileTrees.length} trees to ${activeTree.fileFormat} ${saved}`
          : `Saved ${activeTree.fileFormat} ${saved}`);
        return true;
      }
      return false;
    } catch (error) {
      showCanvasError(`Could not save file: ${error.message}`);
      return false;
    }
  }

  return { saveAs, saveCurrentFile };
}
