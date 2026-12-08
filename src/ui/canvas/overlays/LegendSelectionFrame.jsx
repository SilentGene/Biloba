import { X } from "lucide-react";
import { useCanvasContext } from "../CanvasContext.js";
import { useLanguage } from "../../../i18n.jsx";

// The frame and alignment buttons around the selected legend.
export function LegendSelectionFrame() {
  const { t } = useLanguage();
  const { focusedLegend, focusedLegendMetrics, onLegendDelete, setFocusedLegendId, setHoveredLegendId } = useCanvasContext();
  return (
    <div
      className="legend-selection-frame"
      style={{
        left: focusedLegend.x - 5,
        top: focusedLegend.y - 5,
        width: focusedLegendMetrics.width + 10,
        height: focusedLegendMetrics.height + 10
      }}
    >
      <button
        type="button"
        className="legend-selection-close"
        aria-label={t("Delete legend {name}", { name: focusedLegend.title })}
        title={t("Delete legend")}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => {
          setFocusedLegendId(null);
          setHoveredLegendId(null);
          onLegendDelete?.(focusedLegend.id);
        }}
      >
        <X size={13} strokeWidth={2.2} />
      </button>
    </div>
  );
}
