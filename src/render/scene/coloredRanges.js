import { clampNumber } from "../../utils/numbers.js";
import { defaultColoredRangeLabelFontSize } from "../../datasets/config.js";

// Share of the fill opacity a gradient range starts with on the root side.
export const coloredRangeGradientStart = 0.1;

/**
 * A fill that fades from coloredRangeGradientStart of the color's alpha at `origin` (the root side) to
 * all of it at `destination`. radial: a ring gradient around `origin` that starts at `startOffset`
 * (0-1) of the way to `destination`.
 */
export function fadedRangeFill(scope, fillColor, origin, destination, { radial = false, startOffset = 0 } = {}) {
  const end = fillColor.clone();
  const start = fillColor.clone();
  start.alpha = fillColor.alpha * coloredRangeGradientStart;
  return new scope.Color({
    gradient: { stops: [[start, clampNumber(startOffset, 0, 1, 0)], [end, 1]], radial },
    origin: new scope.Point(origin),
    destination: new scope.Point(destination)
  });
}

// Colored range backgrounds and their labels in every layout.
export function createColoredRangeDrawing({ addContent, createText, cx, cy, drawText, isRectangular, links, offsetLabelPoint, radialTrackPoint, scope }) {
  // A ring sector. rounded: its four corners are quarter ellipses in (angle, radius) space, so they
  // follow the arcs.
  function drawRadialRangeSector({ startAngle, endAngle, innerRadius, outerRadius, fillColor, strokeColor, strokeWidth, rounded = false, gradient = false }) {
    const path = new scope.Path();
    const span = Math.max(0.0001, endAngle - startAngle);
    const thickness = outerRadius - innerRadius;
    const cornerRadius = (radius) => (
      rounded && radius > 0 ? Math.max(0, Math.min(4, thickness / 2, (radius * span) / 2)) : 0
    );
    const outerCorner = cornerRadius(outerRadius);
    const innerCorner = innerRadius > 4 ? cornerRadius(innerRadius) : 0;
    const outerAngle = outerCorner / outerRadius;
    const innerAngle = innerCorner > 0 ? innerCorner / innerRadius : 0;
    const quarterSteps = 6;
    const add = (angle, radius) => path.add(new scope.Point(radialTrackPoint(angle, radius)));
    const corner = (centerAngle, centerRadius, dAngle, dRadius, angleOf, radiusOf) => {
      if (!dAngle || !dRadius) {
        add(centerAngle + angleOf(0, 0) * dAngle, centerRadius + radiusOf(0, 0) * dRadius);
        return;
      }
      for (let index = 0; index <= quarterSteps; index += 1) {
        const t = (Math.PI / 2) * (index / quarterSteps);
        add(centerAngle + angleOf(Math.cos(t), Math.sin(t)) * dAngle, centerRadius + radiusOf(Math.cos(t), Math.sin(t)) * dRadius);
      }
    };
    const arc = (fromAngle, toAngle, radius) => {
      const length = toAngle - fromAngle;
      const steps = Math.max(2, Math.ceil(Math.abs(length) / (Math.PI / 72)));
      for (let index = 1; index < steps; index += 1) add(fromAngle + (length * index) / steps, radius);
    };
    // Outer start corner, outer arc, outer end corner.
    corner(startAngle + outerAngle, outerRadius - outerCorner, outerAngle, outerCorner, (c) => -c, (_, s) => s);
    arc(startAngle + outerAngle, endAngle - outerAngle, outerRadius);
    corner(endAngle - outerAngle, outerRadius - outerCorner, outerAngle, outerCorner, (_, s) => s, (c) => c);
    // Inner end corner, inner arc (backwards), inner start corner.
    corner(endAngle - innerAngle, innerRadius + innerCorner, innerAngle, innerCorner, (c) => c, (_, s) => -s);
    arc(endAngle - innerAngle, startAngle + innerAngle, innerRadius);
    corner(startAngle + innerAngle, innerRadius + innerCorner, innerAngle, innerCorner, (_, s) => -s, (c) => -c);
    path.closed = true;
    path.fillColor = gradient && outerRadius > 0
      ? fadedRangeFill(scope, fillColor, radialTrackPoint(0, 0), radialTrackPoint(0, outerRadius), {
        radial: true,
        startOffset: innerRadius / outerRadius
      })
      : fillColor;
    path.strokeColor = strokeWidth > 0 ? strokeColor : null;
    path.strokeWidth = strokeWidth;
    return addContent(path);
  }

  function convexHull(points) {
    const unique = [...new Map(points
      .filter((point) => point?.every(Number.isFinite))
      .map((point) => [`${point[0].toFixed(3)},${point[1].toFixed(3)}`, point])).values()]
      .sort((a, b) => a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]);
    if (unique.length <= 2) return unique;
    const cross = (origin, a, b) => (
      (a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0])
    );
    const lower = [];
    unique.forEach((point) => {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
      lower.push(point);
    });
    const upper = [];
    [...unique].reverse().forEach((point) => {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
      upper.push(point);
    });
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
  }

  function drawUnrootedCladeRange(range, meta, targets, branchStart, rangeNode, fillColor, strokeColor, strokeWidth, pad) {
    const pointCloud = [];
    if (branchStart) pointCloud.push(branchStart);
    if (rangeNode) pointCloud.push([rangeNode.x, rangeNode.y]);
    links.forEach((link) => {
      if (!meta.descendantIds.has(link.childId) && !meta.descendantIds.has(link.nodeId)) return;
      pointCloud.push([link.x1, link.y1], [link.x2, link.y2]);
    });
    targets.forEach((target) => {
      pointCloud.push(target.guideFrom, target.guideTo, ...target.labelSegment);
    });
    const center = branchStart || (rangeNode ? [rangeNode.x, rangeNode.y] : [cx, cy]);
    const padded = pointCloud
      .filter((point) => point?.every(Number.isFinite))
      .map((point) => {
        const dx = point[0] - center[0];
        const dy = point[1] - center[1];
        const length = Math.hypot(dx, dy) || 1;
        return [point[0] + (dx / length) * pad, point[1] + (dy / length) * pad];
      });
    const hull = convexHull([center, ...padded]);
    if (hull.length < 3) return;
    const path = new scope.Path();
    hull.forEach((point) => path.add(new scope.Point(point)));
    path.closed = true;
    // Gradient: from the clade's root towards the hull point farthest from it.
    const farthest = hull.reduce((best, point) => (
      Math.hypot(point[0] - center[0], point[1] - center[1]) > Math.hypot(best[0] - center[0], best[1] - center[1]) ? point : best
    ), hull[0]);
    path.fillColor = range.gradient ? fadedRangeFill(scope, fillColor, center, farthest) : fillColor;
    path.strokeColor = strokeWidth > 0 ? strokeColor : null;
    path.strokeWidth = strokeWidth;
    if (range.roundedCorner !== false) path.smooth({ type: "geometric", factor: 0.18 });
    addContent(path);
    if (range.showLabel !== false) {
      const labelFontSize = clampNumber(range.labelFontSize, 1, 200, defaultColoredRangeLabelFontSize);
      const labelPoint = hull.reduce((best, point) => (point[0] > best[0] ? point : best), hull[0]);
      const point = offsetLabelPoint([labelPoint[0] + Math.max(5, labelFontSize * 0.42), labelPoint[1] + labelFontSize / 3], rangeLabelOffset(range));
      drawText(range.label, point, {
        fillColor: range.color || "#d79a27",
        fontSize: labelFontSize,
        fontWeight: "bold"
      });
    }
  }

  // label_offset_x / label_offset_y of the range (see labelOffset.js).
  function rangeLabelOffset(range) {
    return { x: range.labelOffsetX, y: range.labelOffsetY };
  }

  function coloredRangeLabelOptions(range, point) {
    if (!range.edgeAlignedLabel) {
      return {
        point,
        rotation: 0,
        justification: "left",
        rotationCenter: point
      };
    }
    if (isRectangular) {
      return {
        point,
        rotation: 90,
        justification: "center",
        rotationCenter: point
      };
    }
    const angle = Math.atan2(point[1] - cy, point[0] - cx) * (180 / Math.PI);
    const rotation = angle > 90 || angle < -90 ? angle + 180 : angle;
    return {
      point,
      rotation,
      justification: "center",
      rotationCenter: point
    };
  }

  function drawColoredRangeLabel(range, box, fontSize) {
    const fillColor = range.color || "#d79a27";
    const gap = Math.max(5, fontSize * 0.42);
    const centerY = (box.top + box.bottom) / 2;
    if (range.edgeAlignedLabel && isRectangular) {
      const text = createText(range.label, [0, 0], {
        fillColor,
        fontSize,
        fontWeight: "bold",
        justification: "center"
      });
      text.rotate(90, new scope.Point(0, 0));
      addContent(text);
      const [x, y] = offsetLabelPoint([box.right + gap, centerY], rangeLabelOffset(range));
      text.translate(new scope.Point(x - text.bounds.left, y - text.bounds.center.y));
      return;
    }
    const labelPlacement = coloredRangeLabelOptions(range, offsetLabelPoint([box.right + gap, centerY + fontSize / 3], rangeLabelOffset(range)));
    drawText(range.label, labelPlacement.point, {
      fillColor,
      fontSize,
      fontWeight: "bold",
      justification: labelPlacement.justification,
      rotation: labelPlacement.rotation,
      rotationCenter: labelPlacement.rotationCenter
    });
  }

  function drawRadialColoredRangeLabel(range, angle, radius, fontSize) {
    const point = offsetLabelPoint(radialTrackPoint(angle, radius + Math.max(6, fontSize * 0.5)), rangeLabelOffset(range));
    const rawRotation = (angle * 180) / Math.PI + 90;
    const rotation = rawRotation > 90 && rawRotation < 270 ? rawRotation + 180 : rawRotation;
    drawText(range.label, point, {
      fillColor: range.color || "#d79a27",
      fontSize,
      fontWeight: "bold",
      justification: range.edgeAlignedLabel ? "center" : "left",
      rotation: range.edgeAlignedLabel ? rotation : 0,
      rotationCenter: point
    });
  }

  return {
    drawColoredRangeLabel, drawRadialColoredRangeLabel, drawRadialRangeSector,
    drawUnrootedCladeRange
  };
}
