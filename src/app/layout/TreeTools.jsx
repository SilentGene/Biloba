import {
  GitFork,
  LayoutTemplate,
  Maximize2,
  Minus,
  Plus,
  RotateCw
} from "lucide-react";
import { DropdownTool, IconButton, ToolButton } from "../../ui/toolbar/controls.jsx";
import { autoTipLabelSizeForLayout, isAutoTipLabelSize, layoutOptions } from "../../model/settings.js";
import { coerceNumber } from "../../utils/numbers.js";
import { rerootMethods } from "../../rerooting.js";
import { useSyncExternalStore } from "react";
import { useAppContext } from "../AppContext.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

// The zoom percentage; it subscribes to the zoom on its own so zooming re-renders only this.
function ZoomLabel({ store }) {
  const scale = useSyncExternalStore(store.subscribe, store.get);
  return <span className="zoom-label">{Math.round(scale * 100)}%</span>;
}

// Zoom, fit, topology, rotate, reroot and prune.
export function TreeTools() {
  const { t } = useLanguage();
  const {
    canvasScaleStore,
    hasActiveTree,
    openMenu,
    rerootActiveTree,
    setOpenMenu,
    setSettings,
    setStatus,
    settings,
    svgRef,
    treeStats
  } = useAppContext();
  return (
    <div className="toolbar-group zoom-tools">
      <IconButton icon={Minus} label={t("Zoom out")} variant="plain" onClick={() => svgRef.current?.zoomBy(0.86)} disabled={!hasActiveTree} />
      <ZoomLabel store={canvasScaleStore} />
      <IconButton icon={Plus} label={t("Zoom in")} variant="plain" onClick={() => svgRef.current?.zoomBy(1.16)} disabled={!hasActiveTree} />
      <ToolButton icon={Maximize2} label={t("Fit")} onClick={() => svgRef.current?.fit()} disabled={!hasActiveTree} />
      <DropdownTool
        icon={LayoutTemplate}
        label={t("Topology")}
        open={openMenu === "layout"}
        onToggle={() => setOpenMenu((value) => (value === "layout" ? null : "layout"))}
        items={translateOptions(layoutOptions, t)}
        selectedId={settings.layout}
        onSelect={(layout) => {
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
        }}
        disabled={!hasActiveTree}
      />
      <ToolButton
        icon={RotateCw}
        label={t("Rotate")}
        onClick={() => {
          setSettings((value) => ({ ...value, boardRotation: (coerceNumber(value.boardRotation, 0) + 90) % 360 }));
          setStatus(t("Rotated canvas 90° right"));
        }}
        disabled={!hasActiveTree}
      />
      <DropdownTool
        icon={GitFork}
        iconSrc="./tool-icons/icon-reroot.svg"
        label={t("Reroot")}
        open={openMenu === "reroot"}
        onToggle={() => setOpenMenu((value) => (value === "reroot" ? null : "reroot"))}
        items={translateOptions(rerootMethods, t)}
        onSelect={rerootActiveTree}
        disabled={!hasActiveTree}
      />
    </div>
  );
}
