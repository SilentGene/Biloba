import { Minus, Plus } from "lucide-react";
import { IconButton } from "../../ui/toolbar/controls.jsx";
import { useRef, useState, useSyncExternalStore } from "react";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";
import { parseZoomText } from "../../utils/zoomText.js";
import { ToolbarTool } from "./ToolbarTool.jsx";

// The zoom percentage, which can be typed over: Enter or leaving the field applies it, Escape
// puts it back. It subscribes to the zoom on its own so zooming re-renders only this.
function ZoomInput({ store, disabled, onZoomBy }) {
  const { t } = useLanguage();
  const scale = useSyncExternalStore(store.subscribe, store.get);
  const [draft, setDraft] = useState(null); // null: nothing typed, shows the current zoom
  const cancelledRef = useRef(false);

  function finish() {
    const typedScale = draft === null || cancelledRef.current ? null : parseZoomText(draft);
    cancelledRef.current = false;
    setDraft(null);
    if (typedScale) onZoomBy(typedScale / store.get());
  }

  function onKeyDown(event) {
    if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
    cancelledRef.current = event.key === "Escape";
    event.currentTarget.blur();
  }

  return (
    <input
      className="zoom-input"
      type="text"
      inputMode="decimal"
      aria-label={t("Zoom level")}
      title={t("Zoom level")}
      value={draft ?? `${Math.round(scale * 100)}%`}
      disabled={disabled}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={finish}
    />
  );
}

// Zoom, then the tree tools that fit (fit, topology, rotate, reroot; useToolbarTools).
export function TreeTools({ tools }) {
  const { t } = useLanguage();
  const { canvasScaleStore, hasActiveTree, svgRef } = useAppContext();
  return (
    <div className="toolbar-group zoom-tools">
      <IconButton icon={Minus} label={t("Zoom out")} variant="plain" onClick={() => svgRef.current?.zoomBy(0.86)} disabled={!hasActiveTree} />
      <ZoomInput store={canvasScaleStore} disabled={!hasActiveTree} onZoomBy={(multiplier) => svgRef.current?.zoomBy(multiplier)} />
      <IconButton icon={Plus} label={t("Zoom in")} variant="plain" onClick={() => svgRef.current?.zoomBy(1.16)} disabled={!hasActiveTree} />
      {tools.map((tool) => <ToolbarTool key={tool.key} tool={tool} />)}
    </div>
  );
}
