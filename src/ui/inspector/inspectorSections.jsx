import {
  BranchControls,
  LayoutControls,
  NodeLabelControls,
  NodeSymbolControls,
  TipLabelControls
} from "./appearanceSections.jsx";
import { TimeTreeControls } from "./timeTreeSection.jsx";

// The panel's sections in order: their titles, icons, toggles, reset actions and content.
export function buildInspectorSections({
  nodeLabelRange, nodeLabelRanges, onAddDatasetText, resetBranchLabels, resetBranches, resetLayout,
  resetNodeSymbols, resetTimeTree, resetTipLabels, settings, t, timeTree, tipCount, update, updateColor
}) {
  const sectionIcons = {
    layout: "./tool-icons/icon-layout.svg",
    tips: "./tool-icons/icon-title-leaf_text.svg",
    branch: "./tool-icons/icon-title-branch.svg",
    "node-labels": "./tool-icons/icon-title-branch_label.svg",
    "node-symbol": "./tool-icons/icon-title-node_symbol.svg",
    "time-tree": "./tool-icons/icon-title-time_tree.svg"
  };

  const sections = [
    { key: "layout", label: t("Layout"), iconSrc: sectionIcons.layout, onReset: resetLayout, content: <LayoutControls settings={settings} update={update} /> },
    {
      key: "tips",
      label: t("Leaf Label"),
      iconSrc: sectionIcons.tips,
      onReset: resetTipLabels,
      checked: settings.showLabels,
      onToggle: (showLabels) => update({ showLabels }),
      content: <TipLabelControls settings={settings} tipCount={tipCount} update={update} updateColor={updateColor} />
    },
    { key: "branch", label: t("Branch"), iconSrc: sectionIcons.branch, onReset: resetBranches, content: <BranchControls settings={settings} update={update} updateColor={updateColor} /> },
    {
      key: "node-labels",
      label: t("Branch Label"),
      iconSrc: sectionIcons["node-labels"],
      onReset: resetBranchLabels,
      checked: settings.showBootstrap,
      onToggle: (showBootstrap) => update({ showBootstrap }),
      content: <NodeLabelControls settings={settings} update={update} updateColor={updateColor} nodeLabelRange={nodeLabelRange} nodeLabelRanges={nodeLabelRanges} timeTree={timeTree} />
    },
    {
      key: "node-symbol",
      label: t("Node Symbol"),
      iconSrc: sectionIcons["node-symbol"],
      onReset: resetNodeSymbols,
      content: <NodeSymbolControls settings={settings} update={update} />
    },
    {
      key: "time-tree",
      label: t("Time Tree"),
      iconSrc: sectionIcons["time-tree"],
      onReset: resetTimeTree,
      content: <TimeTreeControls settings={settings} timeTree={timeTree} update={update} updateColor={updateColor} onAddDatasetText={onAddDatasetText} />
    }
  ];

  return { sections };
}
