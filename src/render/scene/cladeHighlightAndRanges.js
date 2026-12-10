import paper from "paper/dist/paper-core.js";
import { arrayMax, arrayMin, clampNumber } from "../../utils/numbers.js";
import { fadedRangeFill } from "./coloredRanges.js";
import { defaultColoredRangeBorderOpacity, defaultColoredRangeBorderWidth, defaultColoredRangeFillOpacity, defaultColoredRangeLabelFontSize } from "../../datasets/config.js";

// The shaded area behind the hovered clade's labels. Drawn by the hover pass, below the ranges.
export function drawCladeHighlight({
  addContent, drawRadialRangeSector, highlightedIds, hoveredNodeId, incomingBranchOneThirdPoint,
  isRectangular, isUnrooted, labelBounds, labelRadius, leafLabelTargets, nodes,
  radialAnglesForTargets, scope, unscaledRadiusFromPoint
}) {
  if (labelBounds) {
    const fillColor = new paper.Color(1, 0.92, 0.82, 0.18);
    if (!isRectangular && !isUnrooted) {
      const targets = leafLabelTargets.filter((target) => highlightedIds?.has(target.leaf.id));
      const angles = radialAnglesForTargets(targets, highlightedIds);
      const hoveredNode = nodes.find((node) => node.id === hoveredNodeId);
      if (angles && hoveredNode) {
        const branchStart = incomingBranchOneThirdPoint(hoveredNodeId);
        const nodeRadius = unscaledRadiusFromPoint([hoveredNode.x, hoveredNode.y]);
        const branchRadius = branchStart ? unscaledRadiusFromPoint(branchStart) : nodeRadius;
        const targetRadii = targets.flatMap((target) => [
          unscaledRadiusFromPoint(target.textPoint),
          unscaledRadiusFromPoint(target.guideTo)
        ]);
        drawRadialRangeSector({
          startAngle: angles.start,
          endAngle: angles.end,
          innerRadius: Math.max(0, Math.min(branchRadius, nodeRadius) - 4),
          outerRadius: Math.max(labelRadius, ...targetRadii) + 8,
          fillColor,
          strokeColor: null,
          strokeWidth: 0
        });
      }
    } else {
      addContent(new scope.Path.Rectangle({
        from: [labelBounds.left, labelBounds.top],
        to: [labelBounds.right, labelBounds.bottom],
        fillColor
      }));
    }
  }
}

// Draws every colored range.
export function drawColoredRanges({
  addContent, coloredRanges, datasetTrackBaseRadius, drawColoredRangeLabel, drawRadialColoredRangeLabel,
  drawRadialRangeSector, drawUnrootedCladeRange, incomingBranchOneThirdPoint, isRectangular,
  isUnrooted, labelRadius, leafLabelTargets, nodeMeta, nodes, radialAnglesForTargets, radialInner,
  scope, settings, treeLeftEdge, unscaledRadiusFromPoint
}) {
  const outerLabelRadius = !isRectangular && !isUnrooted && leafLabelTargets.length
    ? Math.max(labelRadius, arrayMax(leafLabelTargets.flatMap((target) => [target.textPoint, ...target.labelSegment]).map(unscaledRadiusFromPoint)))
    : labelRadius;
  const alignedOuterRadius = Math.min(
    outerLabelRadius + 8,
    Math.max(outerLabelRadius, datasetTrackBaseRadius - 2)
  );
  const alignedLabelRight = isRectangular && leafLabelTargets.length ? arrayMax(leafLabelTargets.map((target) => target.box.right)) + 6 : 0;
  const alignedLabelLeft = isRectangular && leafLabelTargets.length ? arrayMin(leafLabelTargets.map((target) => target.box.left)) - 6 : 0;
  coloredRanges.forEach((range, rangeIndex) => {
    (range.nodeIds || []).forEach((nodeId) => {
      const meta = nodeMeta.get(nodeId);
      if (!meta || !leafLabelTargets.length) return;
      const targets = leafLabelTargets.filter((target) => meta.descendantIds.has(target.leaf.id));
      if (!targets.length) return;
      const labelLeft = arrayMin(targets.map((target) => target.textPoint[0]));
      const labelTop = arrayMin(targets.map((target) => target.textPoint[1] - settings.labelSize));
      const labelRight = arrayMax(targets.map((target) => target.textPoint[0] + Math.max(36, target.label.length * settings.labelSize * 0.58)));
      const labelBottom = arrayMax(targets.map((target) => target.textPoint[1] + settings.labelSize * 0.35));
      const cladeLeft = arrayMin(targets.map((target) => Math.min(target.textPoint[0], target.guideFrom[0], target.guideTo[0])));
      const cladeTop = arrayMin(targets.map((target) => Math.min(target.textPoint[1] - settings.labelSize, target.guideFrom[1], target.guideTo[1])));
      const cladeRight = arrayMax(targets.map((target) => Math.max(target.textPoint[0] + Math.max(36, target.label.length * settings.labelSize * 0.58), target.guideFrom[0], target.guideTo[0])));
      const cladeBottom = arrayMax(targets.map((target) => Math.max(target.textPoint[1] + settings.labelSize * 0.35, target.guideFrom[1], target.guideTo[1])));
      const rangeScope = ["label", "full"].includes(range.rangeScope) ? range.rangeScope : "clade";
      const branchStart = incomingBranchOneThirdPoint(nodeId);
      const rangeNode = nodes.find((node) => node.id === nodeId);
      const left = rangeScope === "label"
        ? labelLeft
        : rangeScope === "full"
          ? treeLeftEdge
          : cladeLeft;
      const top = rangeScope === "label" ? labelTop : cladeTop;
      const right = rangeScope === "label" ? labelRight : cladeRight;
      const bottom = rangeScope === "label" ? labelBottom : cladeBottom;
      const borderWidth = range.showBorder === false ? 0 : clampNumber(range.borderWidth, 0, 100, defaultColoredRangeBorderWidth);
      const fillColor = new paper.Color(range.color || "#d79a27");
      fillColor.alpha = clampNumber(range.fillOpacity, 0, 1, defaultColoredRangeFillOpacity);
      const strokeColor = new paper.Color(range.borderColor || range.color || "#d79a27");
      strokeColor.alpha = clampNumber(range.borderOpacity, 0, 1, defaultColoredRangeBorderOpacity);
      const pad = isRectangular ? 6 + rangeIndex * 2 : 8;
      if (isUnrooted && rangeScope !== "clade") return;
      if (isUnrooted) {
        drawUnrootedCladeRange(range, meta, targets, branchStart, rangeNode, fillColor, strokeColor, borderWidth, pad);
        return;
      }
      if (!isRectangular && !isUnrooted) {
        const angles = radialAnglesForTargets(targets, meta.descendantIds);
        if (!angles) return;
        const labelPoints = targets.flatMap((target) => [target.textPoint, ...target.labelSegment]);
        const labelRadii = labelPoints.map(unscaledRadiusFromPoint);
        const nodeRadius = rangeNode ? unscaledRadiusFromPoint([rangeNode.x, rangeNode.y]) : radialInner;
        const branchRadius = branchStart ? unscaledRadiusFromPoint(branchStart) : nodeRadius;
        // Every range ends on the same circle, just outside the longest label, and never reaches
        // into the dataset tracks that start behind the labels.
        const outerRadius = alignedOuterRadius;
        const innerRadius = rangeScope === "label"
          ? Math.max(radialInner, arrayMin(labelRadii) - pad)
          : rangeScope === "full"
            ? Math.max(0, radialInner - pad)
            : Math.max(radialInner, Math.min(branchRadius, nodeRadius));
        drawRadialRangeSector({
          startAngle: angles.start,
          endAngle: angles.end,
          innerRadius,
          outerRadius,
          fillColor,
          strokeColor,
          strokeWidth: borderWidth,
          rounded: range.roundedCorner !== false,
          gradient: range.gradient === true
        });
        if (range.showLabel !== false) {
          const labelFontSize = clampNumber(range.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize);
          drawRadialColoredRangeLabel(range, angles.mid, outerRadius, labelFontSize);
        }
        return;
      }
      // The label side of every range ends on one line, just past the longest label of the tree.
      let rangeLeft = rangeScope === "clade" && branchStart ? Math.min(left - pad, branchStart[0]) : left - pad;
      let rangeRight = rangeScope === "clade" && branchStart ? Math.max(right + pad, branchStart[0]) : right + pad;
      if (settings.invertTree) rangeLeft = Math.min(rangeLeft, alignedLabelLeft);
      else rangeRight = Math.max(branchStart ? branchStart[0] : -Infinity, alignedLabelRight);
      // Gradient: faint on the root side (left, or right when the tree is inverted).
      const middleY = (top + bottom) / 2;
      const rectangleFill = range.gradient
        ? fadedRangeFill(scope, fillColor, [settings.invertTree ? rangeRight : rangeLeft, middleY], [settings.invertTree ? rangeLeft : rangeRight, middleY])
        : fillColor;
      addContent(new scope.Path.Rectangle({
        from: [rangeLeft, top - 2],
        to: [rangeRight, bottom + 2],
        radius: range.roundedCorner === false ? 0 : 4,
        fillColor: rectangleFill,
        strokeColor: borderWidth > 0 ? strokeColor : null,
        strokeWidth: borderWidth
      }));
      if (range.showLabel !== false) {
        const labelFontSize = clampNumber(range.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize);
        drawColoredRangeLabel(range, {
          left: rangeLeft,
          top: top - 2,
          right: rangeRight,
          bottom: bottom + 2
        }, labelFontSize);
      }
    });
  });
}
