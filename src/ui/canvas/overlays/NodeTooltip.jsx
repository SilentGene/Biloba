import { labelTextFromStyle } from "../../../model/styles.js";
import { useCanvasContext } from "../CanvasContext.js";
import { useLanguage } from "../../../i18n.jsx";

// Details of the node or leaf under the pointer.
export function NodeTooltip() {
  const { t } = useLanguage();
  const {
    labelStyleForNode,
    positions,
    tooltip,
    tooltipCladeName,
    tooltipIsTip,
    tooltipMeta,
    tooltipPosition,
    tooltipRef,
    tooltipTitle
  } = useCanvasContext();
  // A leaf shows the label as drawn (after Replace, Edit text or a dataset's new label), with the original below it.
  const originalTipLabel = tooltipIsTip ? tooltipTitle : "";
  const shownTipLabel = tooltipIsTip
    ? labelTextFromStyle(labelStyleForNode(tooltipMeta.node.id, "tip"), originalTipLabel)
    : "";
  const tipLabelChanged = tooltipIsTip && shownTipLabel !== originalTipLabel;
  return (
    <div
      ref={tooltipRef}
      className="node-tooltip"
      style={{
        left: tooltipPosition?.left ?? tooltip.x,
        top: tooltipPosition?.top ?? tooltip.y
      }}
    >
      <strong>{tooltipIsTip ? shownTipLabel : tooltipTitle}</strong>
      {tipLabelChanged && <span className="node-tooltip-wrap"><span>{t("Original label")}</span>: {originalTipLabel}</span>}
      {!tooltipIsTip && tooltipMeta.node.name && <span className="node-tooltip-wrap"><span>{t("Label")}</span>: {tooltipMeta.node.name}</span>}
      {tooltipCladeName.trim() && <span className="node-tooltip-wrap"><span>{t("Clade name")}</span>: {tooltipCladeName}</span>}
      <span>{t("Node ID: {id}", { id: tooltipMeta.node.id })}</span>
      <span>{t("Children: {count}", { count: tooltipMeta.node.children.length })}</span>
      <span>{t("Leaves: {count}", { count: tooltipMeta.leafCount })}</span>
      <span>{t("Branch length: {value}", { value: tooltipMeta.node.length.toFixed(6) })}</span>
      <span>{t("Distance: {value}", { value: (positions.get(tooltipMeta.node.id)?.distance || 0).toFixed(6) })}</span>
    </div>
  );
}
