import { drawSymbol } from "../symbols.js";
import { labelTextFromStyle } from "../../model/styles.js";

// A leaf label's guide line and text; the hover and search passes draw them again highlighted.
export function createLeafLabelDrawing({ drawLine, drawText, leafTextOptions, selectedTipIds, settings }) {
  function drawLeafGuide(target, highlighted = false) {
    const selected = selectedTipIds.has(target.leaf.id);
    drawLine(target.guideFrom, target.guideTo, {
      strokeColor: selected ? "#d92d20" : highlighted ? "#d07b2c" : settings.guideColor,
      strokeWidth: selected ? settings.guideWidth + 1.8 : highlighted ? settings.guideWidth + 1.4 : settings.guideWidth,
      opacity: 1,
      dashArray: [2, 4]
    });
  }

  function drawLeafText(target, highlighted = false, matched = false) {
    drawText(target.label, target.textPoint, leafTextOptions(target, highlighted, matched));
  }

  return { drawLeafGuide, drawLeafText };
}

// Draws branch labels (support values or symbols) and leaf labels, recording each leaf label's
// items with `mark`, and all branch labels together as "branchLabels".
export function drawTreeLabels({
  addContent, branchLabelAnchor, branchLabelTextPlacement, drawLeafGuide, drawLeafText, drawText,
  labelStyleForNode, leafLabelTargets, mark, nodeLabelValue, nodeMeta, nodes, scope, settings,
  shouldDrawNodeLabel
}) {
  if (settings.showBootstrap) {
    mark("branchLabels", () => nodes.forEach((drawnNode) => {
      const meta = nodeMeta.get(drawnNode.id);
      const labelStyle = labelStyleForNode(drawnNode.id, "branch");
      if (!shouldDrawNodeLabel(meta) && !labelStyle?.hasTextOverride) return;
      const value = nodeLabelValue(meta);
      const labelText = labelTextFromStyle(labelStyle, value?.text || drawnNode.id);
      const labelSize = labelStyle?.size ?? settings.nodeLabelSize * (labelStyle?.sizeFactor || 1);
      if (settings.nodeLabelStyle === "text") {
        const labelPlacement = branchLabelTextPlacement(drawnNode.id);
        drawText(labelText, labelPlacement.point, {
          fillColor: labelStyle?.color || settings.nodeLabelColor,
          background: labelStyle?.background,
          fontSize: labelSize,
          fontFamily: settings.labelFont,
          fontWeight: labelStyle?.bold ? "bold" : "normal",
          fontStyle: labelStyle?.italic ? "italic" : "normal",
          justification: "center",
          rotation: labelPlacement.rotation
        });
        return;
      }
      const rule = settings.nodeLabelStyle === "different-symbols" && value.numeric !== null
        ? (settings.symbolRules || []).find((item) => value.numeric >= item.min && value.numeric <= item.max)
        : null;
      if (settings.nodeLabelStyle === "different-symbols" && !rule) return;
      const labelAnchor = branchLabelAnchor(drawnNode.id, "inline");
      drawSymbol(scope, addContent, labelAnchor, {
        shape: rule?.shape ?? settings.symbolShape,
        fillColor: rule?.fillColor ?? settings.symbolFillColor,
        borderColor: rule?.borderColor ?? settings.symbolBorderColor,
        borderWidth: rule?.borderWidth ?? settings.symbolBorderWidth,
        size: rule?.size ?? settings.symbolSize
      });
    }));
  }

  if (settings.showLabels) {
    leafLabelTargets.forEach((target) => {
      if (settings.alignTips) mark(`guide:${target.leaf.id}`, () => drawLeafGuide(target));
      mark(`text:${target.leaf.id}`, () => drawLeafText(target));
    });
  }
}
