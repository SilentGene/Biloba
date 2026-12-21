import { plainLabelText } from "../../../model/labelMarkup.js";
import { labelTextFromStyle } from "../../../model/styles.js";
import { formatTimeValue, nodeInterval } from "../../../model/timeTree.js";
import { useCanvasContext } from "../CanvasContext.js";
import { useLanguage } from "../../../i18n.jsx";

// Details of the node or leaf under the pointer.
export function NodeTooltip() {
  const { t } = useLanguage();
  const {
    labelStyleForNode,
    positions,
    timeTree,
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
    ? plainLabelText(labelTextFromStyle(labelStyleForNode(tooltipMeta.node.id, "tip"), originalTipLabel))
    : "";
  const tipLabelChanged = tooltipIsTip && shownTipLabel !== originalTipLabel;
  // A time tree's node age, and its age interval, in the units shown on the time axis.
  const age = timeTree?.active ? timeTree.info.ages.get(tooltipMeta.node.id) : undefined;
  const interval = age === undefined ? null : nodeInterval(tooltipMeta.node, timeTree.intervalKey);
  const shownInterval = interval?.map((value) => timeTree.scale.value(value)).sort((a, b) => a - b);
  const unit = timeTree?.active && timeTree.unit ? ` ${timeTree.unit}` : "";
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
      {age !== undefined && <span>{t("Node age: {value}", { value: `${formatTimeValue(timeTree.scale.value(age), null)}${unit}` })}</span>}
      {shownInterval && <span>{t("Age interval: {value}", { value: `${formatTimeValue(shownInterval[0], null)} – ${formatTimeValue(shownInterval[1], null)}${unit}` })}</span>}
    </div>
  );
}
