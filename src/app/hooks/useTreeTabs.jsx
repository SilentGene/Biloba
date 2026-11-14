import { Modal } from "antd";
import { countNewickLeaves } from "../../io/newick.js";
import { createDefaultSettings, defaultSettings, tipLabelSamplingInfo } from "../../model/settings.js";
import { groupTreeFiles, selectedTreeForFile } from "../../treeFiles.js";

// Adding and closing tree tabs, and the warning for very large trees.
export function useTreeTabs({ replaceEditorUpdate, selectedTreeByFileRef, t, treeTabs, updateEditor }) {
  function addTreeTabs(tabs) {
    const fileId = crypto.randomUUID();
    const nextTabs = tabs.map((tab) => ({ ...tab, fileId, id: crypto.randomUUID(), isDirty: false }));
    const activeId = nextTabs.at(-1)?.id || null;
    if (!nextTabs.length) return nextTabs;
    replaceEditorUpdate((present) => ({
      ...present,
      treeTabs: [...present.treeTabs, ...nextTabs],
      activeTreeId: activeId,
      settings: createDefaultSettings(),
      datasets: [],
      selectedDataset: null,
      collapsedNodeIds: new Set(),
      rotatedNodeIds: new Set(),
      coloredRanges: [],
      branchStyles: [],
      labelStyles: [],
      nodeStyles: [],
      legends: [],
      notes: ""
    }));
    return nextTabs;
  }

  function showTipLabelSamplingWarning(tabs, viewSettings = createDefaultSettings()) {
    if (viewSettings.showLabels === false || viewSettings.sampleTipLabels === false) return;
    const layout = viewSettings.layout || defaultSettings.layout;
    const sampledTrees = tabs
      .map((tab) => ({
        name: tab.name,
        sampling: tipLabelSamplingInfo(countNewickLeaves(tab.newick), layout)
      }))
      .filter((tab) => tab.sampling);
    if (!sampledTrees.length) return;

    const content = sampledTrees.length === 1
      ? t(
          "This tree contains {total} tip labels. Biloba is showing about {shown} labels in the current layout to keep rendering responsive. You can try showing all labels, but rendering may be slower. All tips and branches are still present.",
          {
            total: sampledTrees[0].sampling.leafCount.toLocaleString(),
            shown: sampledTrees[0].sampling.visibleCount.toLocaleString()
          }
        )
      : (
          <div>
            <p>{t("Some loaded trees contain many tip labels. Biloba is sampling labels to keep rendering responsive. You can try showing all labels, but rendering may be slower. All tips and branches are still present.")}</p>
            <ul>
              {sampledTrees.map((tab, index) => (
                <li key={`${tab.name}-${index}`}>
                  {tab.name}: {tab.sampling.leafCount.toLocaleString()} tips, {t("about {value} labels shown", { value: tab.sampling.visibleCount.toLocaleString() })}
                </li>
              ))}
            </ul>
          </div>
        );

    Modal.confirm({
      title: t("Tip labels are being sampled"),
      content: (
        <>
          {content}
          <p>{t("You can switch this at any time with Sample labels under Leaf Text.")}</p>
        </>
      ),
      okText: t("Show all tip labels"),
      cancelText: t("Keep sampled labels"),
      // The opened file is the active one now; its view settings remember the choice.
      onOk: () => updateEditor((present) => ({
        ...present,
        settings: { ...present.settings, sampleTipLabels: false }
      }))
    });
  }

  function closeTreeTab(tabId) {
    const closingTree = treeTabs.find((tab) => tab.id === tabId);
    if (!closingTree) return;
    const fileId = closingTree.fileId || closingTree.id;
    const closingIds = new Set(treeTabs.filter((tab) => (tab.fileId || tab.id) === fileId).map((tab) => tab.id));
    updateEditor((present) => {
      const closingIndex = present.treeTabs.findIndex((tab) => tab.id === tabId);
      if (closingIndex < 0) return present;
      const nextTabs = present.treeTabs.filter((tab) => !closingIds.has(tab.id));
      const isClosingActive = closingIds.has(present.activeTreeId);
      const files = groupTreeFiles(present.treeTabs);
      const fileIndex = files.findIndex((file) => file.id === fileId);
      const fallbackFile = files[fileIndex + 1] || files[fileIndex - 1];
      const fallbackTab = fallbackFile
        ? selectedTreeForFile(fallbackFile, null, selectedTreeByFileRef.current.get(fallbackFile.id))
        : null;
      return {
        ...present,
        treeTabs: nextTabs,
        activeTreeId: isClosingActive ? fallbackTab?.id || null : present.activeTreeId,
        ...(nextTabs.length
          ? {}
          : {
              datasets: [],
              selectedDataset: null,
              collapsedNodeIds: new Set(),
              rotatedNodeIds: new Set(),
              coloredRanges: [],
              branchStyles: [],
              labelStyles: [],
              nodeStyles: [],
              legends: [],
              notes: ""
            })
      };
    }, { preserveDirty: true });
  }

  return { addTreeTabs, closeTreeTab, showTipLabelSamplingWarning };
}
