import { Modal } from "antd";
import { countNewickLeaves, duplicateTipNames } from "../../io/newick.js";
import { createDefaultSettings, defaultSettings, tipLabelSamplingInfo } from "../../model/settings.js";
import { groupTreeFiles, selectedTreeForFile } from "../../treeFiles.js";

// Closing tree tabs, and the warnings about opened trees (very large ones, leaves with the same name).
export function useTreeTabs({ selectedTreeByFileRef, t, treeTabs, updateEditor }) {
  // Unlike the static Modal.confirm, it has the app's theme.
  const [modal, modalHolder] = Modal.useModal();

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

    modal.confirm({
      title: t("Only some leaf labels are shown"),
      width: 400,
      centered: true,
      content: (
        <div className="label-sampling-content">
          {sampledTrees.length === 1
            ? t("This tree has {total} leaf labels; only {shown} of them are shown now.", {
                shown: sampledTrees[0].sampling.visibleCount.toLocaleString(),
                total: sampledTrees[0].sampling.leafCount.toLocaleString()
              })
            : (
              <ul>
                {sampledTrees.map((tab, index) => (
                  <li key={`${tab.name}-${index}`}>
                    <span title={tab.name}>{tab.name}</span>
                    <span>{tab.sampling.visibleCount.toLocaleString()} / {tab.sampling.leafCount.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          <small>{t("Showing all may slow down drawing.")}</small>
          <small>{t("You can change this later in the {panel} panel on the right.", { panel: t("Leaf Label") })}</small>
        </div>
      ),
      okText: t("Show all"),
      cancelText: t("Keep sampled"),
      // The opened file is the active one now; its view settings remember the choice.
      onOk: () => updateEditor((present) => ({
        ...present,
        settings: { ...present.settings, sampleTipLabels: false }
      }))
    });
  }

  // Tips with the same name cannot be told apart by datasets or saved edits, so say so on opening.
  function showDuplicateTipWarning(tabs) {
    const trees = tabs
      .map((tab) => ({ name: tab.name, duplicates: duplicateTipNames(tab.newick) }))
      .filter((tab) => tab.duplicates.length);
    if (!trees.length) return;
    const shownNames = 8;
    Modal.warning({
      title: t("Some leaves have the same name"),
      content: (
        <>
          <p>{t("A dataset row that names one of these leaves styles only one of them, and edits to them are saved by node number. Give each leaf its own name in the tree file to style them separately.")}</p>
          <ul>
            {trees.map((tab, index) => (
              <li key={`${tab.name}-${index}`}>
                {tab.name}: {tab.duplicates.slice(0, shownNames).map(({ name, count }) => `${name} (×${count})`).join(", ")}
                {tab.duplicates.length > shownNames ? ` ${t("and {count} more", { count: tab.duplicates.length - shownNames })}` : ""}
              </li>
            ))}
          </ul>
        </>
      )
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
              collapsedNodes: [],
              rotatedNodes: [],
              legends: [],
              notes: ""
            })
      };
    }, { preserveDirty: true });
  }

  return { closeTreeTab, modalHolder, showDuplicateTipWarning, showTipLabelSamplingWarning };
}
