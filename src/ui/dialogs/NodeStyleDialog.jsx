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

export function NodeStyleDialog({ dialog, onCancel, onDraftChange, onApplyRange, onApplyStrip, onApplyBranch, onApplyLabel, onApplyNode, onApplyCladeText }) {
  const draft = dialog?.draft || {};
  const dragRef = useRef({ active: false, startX: 0, startY: 0, x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const scopeLabel = dialog?.scope === "clade" ? "All nodes in this clade" : "This node";
  const labelScopeLabel = dialog?.kind === "tip"
    ? (dialog?.scope === "clade" ? "All tips in this clade" : "This tip")
    : scopeLabel;
  const title = dialog?.type === "text-only"
    ? (dialog.kind === "tip" ? "Edit leaf text" : "Edit node text")
    : dialog?.type === "clade-text" ? "Edit collapse triangle" : dialog?.type === "range"
    ? "Create colored range"
    : dialog?.type === "strip"
      ? "Create colored strip"
    : dialog?.type === "branch"
      ? `Branches: ${scopeLabel}`
      : dialog?.type === "node"
        ? `Node: ${scopeLabel}`
        : dialog?.kind === "tip" && dialog?.scope === "node"
          ? "Edit Leaf Label"
          : `${dialog?.kind === "tip" ? (dialog?.scope === "clade" ? "Leaf labels" : "Leaf Label") : "Labels"}: ${labelScopeLabel}`;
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
              aria-label="Close"
              title="Close"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onCancel}
            >
              <X size={15} />
            </button>
          </div>
          <BasicStyleForm />
          <div className="floating-style-dialog-footer">
            <Button onClick={onCancel}>Cancel</Button>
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
              {dialog.type === "range" ? "Create range" : dialog.type === "strip" ? "Create strip" : "Apply"}
            </Button>
          </div>
        </div>
    </NodeStyleDialogContext.Provider>
  );
}
