import { FoldVertical, GitFork, LayoutTemplate, Maximize2, Paintbrush, RotateCw, Scissors } from "lucide-react";
import { autoTipLabelSizeForLayout, isAutoTipLabelSize, layoutOptions } from "../../model/settings.js";
import { coerceNumber } from "../../utils/numbers.js";
import { rerootMethods } from "../../rerooting.js";
import { collapseActions, pruneModes } from "../appInfo.js";
import { useAppContext } from "../AppContext.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

// The toolbar buttons right of the zoom controls, in their order from left to right. When the
// toolbar is too narrow the last ones move into the More menu (useToolbarOverflow), so each is
// described once here and drawn either as a toolbar button (ToolbarTool) or as menu rows (MoreTools).
// group: tools of one group share a toolbar group; a divider stands between groups.
// A tool with `items` is a dropdown (menu = its openMenu id); one without calls onClick.
export function useToolbarTools() {
  const { t } = useLanguage();
  const {
    hasActiveTree,
    openMenu,
    selectCollapseAction,
    openPruneDialog,
    openStyleRules,
    rerootActiveTree,
    setOpenMenu,
    setSettings,
    setStatus,
    settings,
    styleRulesOpen,
    svgRef,
    toggleReplacePopover,
    treeStats
  } = useAppContext();
  const disabled = !hasActiveTree;

  function selectLayout(layout) {
    setOpenMenu(null);
    setSettings((value) => {
      const currentLabelScale = value.layout === "radial" ? value.layoutScaleX * 2 : value.layoutScaleX;
      const nextLabelScale = layout === "radial" ? value.layoutScaleX * 2 : value.layoutScaleX;
      const shouldUseAutoLabelSize = isAutoTipLabelSize(
        value.labelSize,
        value.layout,
        treeStats.leaves,
        value.radialArc,
        currentLabelScale
      );
      return {
        ...value,
        layout,
        labelSize: shouldUseAutoLabelSize
          ? autoTipLabelSizeForLayout(layout, treeStats.leaves, value.radialArc, nextLabelScale)
          : value.labelSize
      };
    });
    const layoutLabel = layoutOptions.find((option) => option.id === layout)?.label || layout;
    setStatus(t("Layout: {name}", { name: t(layoutLabel) }));
  }

  return [
    { key: "fit", group: "tree", icon: Maximize2, label: t("Fit"), onClick: () => svgRef.current?.fit(), disabled },
    {
      key: "rotate",
      group: "tree",
      icon: RotateCw,
      label: t("Rotate"),
      onClick: () => {
        setSettings((value) => ({ ...value, boardRotation: (coerceNumber(value.boardRotation, 0) + 90) % 360 }));
        setStatus(t("Rotated canvas 90° right"));
      },
      disabled
    },
    {
      key: "topology",
      group: "tree",
      icon: LayoutTemplate,
      label: t("Topology"),
      menu: "layout",
      items: translateOptions(layoutOptions, t),
      selectedId: settings.layout,
      onSelect: selectLayout,
      disabled
    },
    {
      key: "reroot",
      group: "tree",
      icon: GitFork,
      iconSrc: "./tool-icons/icon-reroot.svg",
      label: t("Reroot"),
      menu: "reroot",
      items: translateOptions(rerootMethods, t),
      onSelect: rerootActiveTree,
      disabled
    },
    {
      key: "collapse",
      group: "tree",
      icon: FoldVertical,
      iconSrc: "./tool-icons/icon-collapse.svg",
      label: t("Collapse"),
      menu: "collapse",
      items: translateOptions(collapseActions, t),
      onSelect: selectCollapseAction,
      disabled
    },
    {
      key: "replace",
      group: "edit",
      // Clicks inside .dropdown-tool do not close the Replace popover before it toggles.
      wrapperClassName: "dropdown-tool replace-tool",
      iconSrc: "./tool-icons/replace-icon.svg",
      label: t("Replace"),
      active: openMenu === "replace",
      onClick: toggleReplacePopover,
      disabled
    },
    {
      key: "reduce",
      group: "edit",
      icon: Scissors,
      label: t("Reduce"),
      menu: "prune",
      items: translateOptions(pruneModes, t),
      onSelect: openPruneDialog,
      disabled
    },
    {
      key: "style-editor",
      group: "style",
      icon: Paintbrush,
      label: t("Style Editor"),
      active: styleRulesOpen,
      onClick: () => openStyleRules(),
      disabled
    }
  ];
}
