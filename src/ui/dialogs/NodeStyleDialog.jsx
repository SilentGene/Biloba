import { Button } from "antd";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clampNumber } from "../../utils/numbers.js";
import {
  coloredStripStartPosition,
  coloredStripStyle,
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize
} from "../../datasets/config.js";
import { NodeStyleDialogContext } from "./NodeStyleDialogContext.js";
import { BasicStyleForm } from "./nodeStyle/BasicStyleForm.jsx";
import { useLanguage } from "../../i18n.jsx";

export function NodeStyleDialog({ dialog, onCancel, onDraftChange, onApplyRange, onApplyStrip, onApplyBranch, onApplyLabel, onApplyNode, onApplyCladeText }) {
  const { t } = useLanguage();
  const draft = dialog?.draft || {};
  const dragRef = useRef({ active: false, startX: 0, startY: 0, x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const scopeLabel = dialog?.scope === "clade" ? t("All nodes in this clade") : t("This node");
  const labelScopeLabel = dialog?.kind === "tip"
    ? (dialog?.scope === "clade" ? t("All leaves in this clade") : t("This leaf"))
    : scopeLabel;
  const labelKind = dialog?.kind === "tip" ? (dialog?.scope === "clade" ? t("Leaf labels") : t("Leaf Label")) : t("Labels");
  const title = dialog?.type === "text-only"
    ? (dialog.kind === "tip" ? t("Edit leaf text") : t("Edit node text"))
    : dialog?.type === "clade-text" ? t("Edit collapse triangle") : dialog?.type === "range"
    ? t("Create colored range")
    : dialog?.type === "strip"
      ? t("Create colored strip")
    : dialog?.type === "branch"
      ? t("Branches: {scope}", { scope: scopeLabel })
      : dialog?.type === "node"
        ? t("Node: {scope}", { scope: scopeLabel })
        : dialog?.kind === "tip" && dialog?.scope === "node"
          ? t("Edit Leaf Label")
          : t("{kind}: {scope}", { kind: labelKind, scope: labelScopeLabel });
  const rangeFillOpacity = clampNumber(draft.fillOpacity, 0, 1, defaultColoredRangeFillOpacity);
  const rangeBorderOpacity = clampNumber(draft.borderOpacity, 0, 1, defaultColoredRangeBorderOpacity);
  const rangeBorderWidth = clampNumber(draft.borderWidth, 0, 100, defaultColoredRangeBorderWidth);
  const rangeRoundedCorner = draft.roundedCorner !== false;
  const rangeShowLabel = draft.showLabel !== false;
  const rangeEdgeAlignedLabel = draft.edgeAlignedLabel === true;
  const rangeLabelFontSize = clampNumber(draft.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize);
  const rangeScope = ["label", "clade", "full"].includes(draft.rangeScope) ? draft.rangeScope : "clade";
  const stripStyle = coloredStripStyle({ strip_style: draft.stripStyle }, {});
  const stripStartPosition = coloredStripStartPosition({ start_position: draft.startPosition });
  const stripLabelPosition = draft.labelPosition === "inside" ? "inside" : "outside";
  const stripShowLabels = draft.showLabels !== false;
  const stripLabelColorAuto = draft.labelColorAuto === true;

  useEffect(() => {
    setDragOffset({ x: 0, y: 0 });
    dragRef.current = { active: false, startX: 0, startY: 0, x: 0, y: 0 };
  }, [dialog?.type, dialog?.node?.id]);

  function beginDialogDrag(event) {
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      x: dragOffset.x,
      y: dragOffset.y
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function moveDialogDrag(event) {
    if (!dragRef.current.active) return;
    setDragOffset({
      x: dragRef.current.x + event.clientX - dragRef.current.startX,
      y: dragRef.current.y + event.clientY - dragRef.current.startY
    });
  }

  function endDialogDrag() {
    dragRef.current.active = false;
  }

  if (!dialog) return null;

  const dialogContext = {
    dialog,
    draft,
    onDraftChange,
    rangeBorderOpacity,
    rangeBorderWidth,
    rangeEdgeAlignedLabel,
    rangeFillOpacity,
    rangeLabelFontSize,
    rangeRoundedCorner,
    rangeScope,
    rangeShowLabel,
    stripLabelColorAuto,
    stripLabelPosition,
    stripShowLabels,
    stripStartPosition,
    stripStyle
  };

  return (
    <NodeStyleDialogContext.Provider value={dialogContext}>
    <div
          className="floating-style-dialog"
          style={{ transform: `translate(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px)` }}
          role="dialog"
          aria-modal="false"
          aria-label={title}
          onPointerMove={moveDialogDrag}
          onPointerUp={endDialogDrag}
          onPointerCancel={endDialogDrag}
        >
          <div className="floating-style-dialog-header" onPointerDown={beginDialogDrag}>
            <strong>{title}</strong>
            <button
              type="button"
              aria-label={t("Close")}
              title={t("Close")}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onCancel}
            >
              <X size={15} />
            </button>
          </div>
          <BasicStyleForm />
          <div className="floating-style-dialog-footer">
            <Button onClick={onCancel}>{t("Cancel")}</Button>
            <Button
              type="primary"
              onClick={() => {
                if (dialog.type === "range") onApplyRange(draft);
                if (dialog.type === "strip") onApplyStrip(draft);
                if (dialog.type === "branch") onApplyBranch(draft);
                if (dialog.type === "label" || dialog.type === "text-only") onApplyLabel(draft);
                if (dialog.type === "node") onApplyNode(draft);
                if (dialog.type === "clade-text") onApplyCladeText(draft);
              }}
            >
              {dialog.type === "range" ? t("Create range") : dialog.type === "strip" ? t("Create strip") : t("Apply")}
            </Button>
          </div>
        </div>
    </NodeStyleDialogContext.Provider>
  );
}
