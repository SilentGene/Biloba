import { Minus, Plus } from "lucide-react";
import { IconButton } from "../../ui/toolbar/controls.jsx";
import { useSyncExternalStore } from "react";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";
import { ToolbarTool } from "./ToolbarTool.jsx";

// The zoom percentage; it subscribes to the zoom on its own so zooming re-renders only this.
function ZoomLabel({ store }) {
  const scale = useSyncExternalStore(store.subscribe, store.get);
  return <span className="zoom-label">{Math.round(scale * 100)}%</span>;
}

// Zoom, then the tree tools that fit (fit, topology, rotate, reroot; useToolbarTools).
export function TreeTools({ tools }) {
  const { t } = useLanguage();
  const { canvasScaleStore, hasActiveTree, svgRef } = useAppContext();
  return (
    <div className="toolbar-group zoom-tools">
      <IconButton icon={Minus} label={t("Zoom out")} variant="plain" onClick={() => svgRef.current?.zoomBy(0.86)} disabled={!hasActiveTree} />
      <ZoomLabel store={canvasScaleStore} />
      <IconButton icon={Plus} label={t("Zoom in")} variant="plain" onClick={() => svgRef.current?.zoomBy(1.16)} disabled={!hasActiveTree} />
      {tools.map((tool) => <ToolbarTool key={tool.key} tool={tool} />)}
    </div>
  );
}
