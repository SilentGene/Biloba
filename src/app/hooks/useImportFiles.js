import {
  convertTreeFileToTabs,
  totalTreeTabLeaves,
  totalTreeTabNodes
} from "../../io/newick.js";
import { datasetFileParts, datasetTypeColor, describeDataset } from "../../datasets/parse.js";
import { inferImportFormat } from "../../io/formats.js";
import { styleDatasetTypes } from "../../datasets/effects.js";
import { mergeSettings } from "../../model/settings.js";
import { readProjectNexus, readProjectToml } from "../../io/projectFile.js";
import { editorTabsFromProject } from "../../state/projectEditor.js";
import { t } from "../../i18nCore.js";

// Turning opened files into tree tabs, projects and datasets.
export function useImportFiles({
  addTreeTabs, datasets,
  rememberRecentFile, replaceEditorState, setDatasets, setSelectedDataset, setStatus,
  showDatasetSuccess, showDuplicateTipWarning, showTipLabelSamplingWarning, summarizeDatasetMatches, tree
}) {
  async function importPayloads(payloads, selectedFormat = "auto") {
    for (const file of payloads) {
      const format = inferImportFormat(file, selectedFormat);
      if (format === "toml" || format === "biloba-nexus") {
        const project = format === "toml" ? readProjectToml(file.content) : readProjectNexus(file.content);
        const managed=Number.isInteger(file.libraryTree);
        if (managed) {
          project.activeTree = file.libraryTree;
          // A library rename applies to the project across all its saved versions.
          if (file.libraryNames?.length === project.trees.length) {
            project.trees.forEach((tree, index) => { tree.name = file.libraryNames[index]; });
          }
        }
        const { activeTreeId, edits, tabs } = editorTabsFromProject(project, file, managed ? "bba" : format);
        replaceEditorState((present) => ({
          treeTabs: [...present.treeTabs.filter(tab=>!managed || tab.filePath!==file.path), ...tabs.map(tab=>file.restoredVersion ? {...tab,isDirty:true} : tab)],
          activeTreeId,
          settings: mergeSettings(project.settings),
          datasets: project.datasets,
          selectedDataset: project.datasets[0]?.id || null,
          ...edits,
          legends: project.legends,
          notes: project.notes
        }));
        rememberRecentFile(file, format, { nodeCount: totalTreeTabNodes(tabs), leafCount: totalTreeTabLeaves(tabs) });
        const restored = tabs.length === 1
          ? t("Restored project from {name}", { name: file.name })
          : t("Restored project from {name} ({count} trees)", { name: file.name, count: tabs.length });
        setStatus(project.warnings?.length ? `${restored}. ${project.warnings.join("; ")}` : restored);
        showTipLabelSamplingWarning(tabs, project.settings);
        showDuplicateTipWarning(tabs);
      } else if (["newick", "nexus", "phyloxml", "nexml", "phyjson"].includes(format)) {
        const importedTrees = convertTreeFileToTabs(file, format);
        const addedTrees = addTreeTabs(importedTrees);
        rememberRecentFile(file, format, { nodeCount: totalTreeTabNodes(importedTrees), leafCount: totalTreeTabLeaves(importedTrees) });
        setStatus(importedTrees.length === 1
          ? t("Loaded 1 {format} tree from {name}", { format, name: file.name })
          : t("Loaded {count} {format} trees from {name}", { count: importedTrees.length, format, name: file.name }));
        showTipLabelSamplingWarning(addedTrees);
        showDuplicateTipWarning(addedTrees);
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
          // Their rows are matched to every tree of the file as it is shown (datasets/effects.js).
          const stylesTree = styleDatasetTypes.includes(dataset.type);
          if (stylesTree && !tree) {
            setStatus(t("Open a tree before applying {type} dataset {name}", { type: dataset.type, name: file.name }));
            continue;
          }
          if (!stylesTree) setStatus(t("Imported {type} dataset {name}", { type: info.type, name: file.name }));
          const matchSummary = summarizeDatasetMatches(dataset);
          dataset.matched = matchSummary.matched;
          dataset.skipped = matchSummary.unmatched;
          dataset.unmatchedRows = matchSummary.unmatchedRows;
          if (stylesTree) {
            setStatus(matchSummary.unmatched
              ? t("Applied {type} dataset {name}: {matched}/{total} rules matched, {skipped} skipped", { type: dataset.type, name: file.name, matched: matchSummary.matched, total: matchSummary.total, skipped: matchSummary.unmatched })
              : t("Applied {type} dataset {name}: {matched}/{total} rules matched", { type: dataset.type, name: file.name, matched: matchSummary.matched, total: matchSummary.total }));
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
