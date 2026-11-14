import {
  convertTreeFileToTabs,
  totalTreeTabLeaves,
  totalTreeTabNodes
} from "../../io/newick.js";
import { datasetFileParts, datasetTypeColor, describeDataset } from "../../datasets/parse.js";
import { inferImportFormat } from "../../io/formats.js";
import { isStyleRulesDataset } from "../../datasets/labelRules.js";
import { mergeSettings } from "../../model/settings.js";
import { readProjectNexus, readProjectToml } from "../../io/projectFile.js";
import { editorTabsFromProject } from "../../state/projectEditor.js";

// Turning opened files into tree tabs, projects and datasets.
export function useImportFiles({
  addTreeTabs, applyColoredRangeDataset, applyLeafLabelDataset, applyNodeDataset, datasets,
  rememberRecentFile, replaceEditorState, setDatasets, setSelectedDataset, setStatus,
  showDatasetSuccess, showTipLabelSamplingWarning, summarizeDatasetMatches, tree
}) {
  async function importPayloads(payloads, selectedFormat = "auto") {
    for (const file of payloads) {
      const format = inferImportFormat(file, selectedFormat);
      if (format === "toml" || format === "biloba-nexus") {
        const project = format === "toml" ? readProjectToml(file.content) : readProjectNexus(file.content);
        const { activeEditor, activeTreeId, tabs, treeEditorStates } = editorTabsFromProject(project, file, format);
        replaceEditorState((present) => ({
          treeTabs: [...present.treeTabs, ...tabs],
          activeTreeId,
          settings: mergeSettings(project.settings),
          datasets: project.datasets,
          selectedDataset: project.datasets[0]?.id || null,
          ...activeEditor,
          legends: project.legends,
          notes: project.notes,
          treeEditorStates
        }));
        rememberRecentFile(file, format, { nodeCount: totalTreeTabNodes(tabs), leafCount: totalTreeTabLeaves(tabs) });
        const treeCount = tabs.length === 1 ? "" : ` (${tabs.length} trees)`;
        setStatus(project.warnings?.length
          ? `Restored project from ${file.name}${treeCount}. ${project.warnings.join("; ")}`
          : `Restored project from ${file.name}${treeCount}`);
        showTipLabelSamplingWarning(tabs, project.settings);
      } else if (["newick", "nexus", "phyloxml", "nexml", "phyjson"].includes(format)) {
        const importedTrees = convertTreeFileToTabs(file, format);
        const addedTrees = addTreeTabs(importedTrees);
        rememberRecentFile(file, format, { nodeCount: totalTreeTabNodes(importedTrees), leafCount: totalTreeTabLeaves(importedTrees) });
        setStatus(`Loaded ${importedTrees.length} ${format} ${importedTrees.length === 1 ? "tree" : "trees"} from ${file.name}`);
        showTipLabelSamplingWarning(addedTrees);
      } else {
        // A dataset file may hold several [[dataset.<type>]] tables; each becomes a dataset.
        for (const [partIndex, part] of datasetFileParts(file.content).entries()) {
          const info = describeDataset(part.parseText);
          const dataset = {
            id: crypto.randomUUID(),
            name: file.name,
            enabled: true,
            sourceContent: part.source,
            ...info
          };
          dataset.color = dataset.color || datasetTypeColor(dataset.type, datasets.length + partIndex);
          let appliedResult = null;
          if (dataset.type === "LEAF_LABEL" || dataset.type === "NODE" || dataset.type === "COLORED_RANGE") {
            if (!tree) {
              setStatus(`Open a tree before applying ${dataset.type} dataset ${file.name}`);
              continue;
            }
            // The style rules datasets are matched live (see datasets/labelRules.js), never stored.
            const store = !isStyleRulesDataset(dataset);
            appliedResult = dataset.type === "LEAF_LABEL"
              ? applyLeafLabelDataset(dataset.rows || [], dataset.id, store)
              : dataset.type === "NODE"
                ? applyNodeDataset(dataset.rows || [], dataset.id, store, dataset.config)
                : applyColoredRangeDataset(dataset.rows || [], dataset.id, true, dataset.config);
            if (dataset.type === "LEAF_LABEL") dataset.affectedTips = appliedResult.affectedTips;
            if (dataset.type === "NODE") dataset.affectedNodes = appliedResult.affectedNodes;
            if (dataset.type === "COLORED_RANGE") dataset.affectedRanges = appliedResult.affectedRanges;
          } else {
            setStatus(`Imported ${info.type} dataset ${file.name}`);
          }
          const matchSummary = summarizeDatasetMatches(dataset, appliedResult);
          dataset.matched = matchSummary.matched;
          dataset.skipped = matchSummary.unmatched;
          dataset.unmatchedRows = matchSummary.unmatchedRows;
          if (appliedResult) {
            setStatus(`Applied ${dataset.type} dataset ${file.name}: ${matchSummary.matched}/${matchSummary.total} rules matched${matchSummary.unmatched ? `, ${matchSummary.unmatched} skipped` : ""}`);
          }
          setDatasets((items) => [...items, dataset]);
          setSelectedDataset(dataset.id);
          showDatasetSuccess(dataset, matchSummary);
        }
      }
    }
  }

  return { importPayloads };
}
