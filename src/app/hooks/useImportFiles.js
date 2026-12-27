import {
  cachedNewickTree,
  convertTreeFileToTabs,
  totalTreeTabLeaves,
  totalTreeTabNodes
} from "../../io/newick.js";
import { inferImportFormat } from "../../io/formats.js";
import { styleDatasetTypes } from "../../datasets/effects.js";
import { datasetsFromText, openProject, openTrees } from "../../state/openFile.js";
import { t } from "../../i18nCore.js";
import { errorText } from "../../utils/errorText.js";

// Turning opened files into tree tabs, projects and datasets.
export function useImportFiles({
  datasets, rememberRecentFile, replaceEditorUpdate, setDatasets, setSelectedDataset, setStatus,
  showDatasetSuccess, showDuplicateTipWarning, showTipLabelSamplingWarning, tree
}) {
  // Opens every file it can, then throws an error naming those it could not open. Datasets go
  // to the tree opened with them, whatever the order of the files.
  async function importPayloads(payloads, selectedFormat = "auto") {
    // The file datasets go to; `tree` and `datasets` are those of the last render.
    let target = { tree, count: datasets.length };
    const failures = [];

    function openDocument(file, format) {
      const isProject = format === "toml" || format === "biloba-nexus";
      const opened = isProject ? openProject(file, format) : openTrees(convertTreeFileToTabs(file, format));
      const { activeTreeId, tabs, update } = opened;
      const project = isProject ? opened.project : null;
      if (!tabs.length) return;
      replaceEditorUpdate(update);
      target = {
        tree: cachedNewickTree(tabs.find((tab) => tab.id === activeTreeId).newick),
        count: project ? project.datasets.length : 0
      };
      rememberRecentFile(file, format, { nodeCount: totalTreeTabNodes(tabs), leafCount: totalTreeTabLeaves(tabs) });
      if (project) {
        const restored = tabs.length === 1
          ? t("Restored project from {name}", { name: file.name })
          : t("Restored project from {name} ({count} trees)", { name: file.name, count: tabs.length });
        setStatus(project.warnings?.length ? `${restored}. ${project.warnings.join("; ")}` : restored);
      } else {
        setStatus(tabs.length === 1
          ? t("Loaded 1 {format} tree from {name}", { format, name: file.name })
          : t("Loaded {count} {format} trees from {name}", { count: tabs.length, format, name: file.name }));
      }
      showTipLabelSamplingWarning(tabs, project?.settings);
      showDuplicateTipWarning(tabs);
    }

    // A dataset file may hold several [[dataset.<type>]] tables; each becomes a dataset.
    function addDatasets(file) {
      for (const { dataset, match } of datasetsFromText(file.content, { name: file.name, ...target })) {
        // Their rows are matched to every tree of the file as it is shown (datasets/effects.js).
        const stylesTree = styleDatasetTypes.includes(dataset.type);
        if (stylesTree && !target.tree) {
          setStatus(t("Open a tree before applying {type} dataset {name}", { type: dataset.type, name: file.name }));
          continue;
        }
        if (!stylesTree) {
          setStatus(t("Imported {type} dataset {name}", { type: dataset.type, name: file.name }));
        } else {
          setStatus(match.unmatched
            ? t("Applied {type} dataset {name}: {matched}/{total} rules matched, {skipped} skipped", { type: dataset.type, name: file.name, matched: match.matched, total: match.total, skipped: match.unmatched })
            : t("Applied {type} dataset {name}: {matched}/{total} rules matched", { type: dataset.type, name: file.name, matched: match.matched, total: match.total }));
        }
        target.count += 1;
        setDatasets((items) => [...items, dataset]);
        setSelectedDataset(dataset.id);
        showDatasetSuccess(dataset, match);
      }
    }

    const attempt = (file, open) => {
      try {
        open();
      } catch (error) {
        failures.push(payloads.length > 1 ? `${file.name}: ${errorText(error)}` : errorText(error));
      }
    };
    const datasetFiles = [];
    for (const file of payloads) {
      attempt(file, () => {
        if (file.error) throw new Error(file.error);
        const format = inferImportFormat(file, selectedFormat);
        if (format === "dataset") datasetFiles.push(file);
        else openDocument(file, format);
      });
    }
    for (const file of datasetFiles) attempt(file, () => addDatasets(file));
    if (failures.length) throw new Error(failures.join("; "));
  }

  return { importPayloads };
}
