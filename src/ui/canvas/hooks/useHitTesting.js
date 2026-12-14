import { hitTriangle } from "../../../triangleHitTest.js";
import { legendDimensions } from "../../../model/legends.js";

// Finding the node, leaf label, legend or scale bar under the pointer.
export function useHitTesting({
  collapsedMarkerPoints, isRectangular, leafLabelTargets, legends, nodes, scaleBarLength, settings,
  showScale, viewport
}) {
  function distanceToSegment(point, start, end) {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    if (dx === 0 && dy === 0) return Math.hypot(point[0] - start[0], point[1] - start[1]);
    const t = Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy)));
    const x = start[0] + t * dx;
    const y = start[1] + t * dy;
    return Math.hypot(point[0] - x, point[1] - y);
  }

  function pointInBox(point, box, padding = 0) {
    return point[0] >= box.left - padding && point[0] <= box.right + padding && point[1] >= box.top - padding && point[1] <= box.bottom + padding;
  }

  function pointNearPolyline(point, points, threshold) {
    for (let index = 1; index < points.length; index += 1) {
      if (distanceToSegment(point, points[index - 1], points[index]) <= threshold) return true;
    }
    return false;
  }

  function scaleBarBounds() {
    const sx = 24;
    const sy = 32;
    return {
      left: sx - 10,
      top: sy - 13,
      right: sx + scaleBarLength * viewport.scale + 10,
      bottom: sy + 34
    };
  }

  function hitScaleBarAt(point) {
    return showScale && pointInBox(point, scaleBarBounds());
  }

  function hitLegendAt(screenPoint) {
    return [...legends].reverse().find((legend) => {
      const { width, height } = legendDimensions(legend);
      return pointInBox(screenPoint, { left: legend.x, top: legend.y, right: legend.x + width, bottom: legend.y + height });
    }) || null;
  }

  function hitNodeAt(worldX, worldY) {
    const hitRadius = Math.max(14 / viewport.scale, 5);
    let best = null;
    nodes.forEach((node) => {
      const distance = Math.hypot(node.x - worldX, node.y - worldY);
      if (distance <= hitRadius && (!best || distance < best.distance)) {
        best = { node, distance };
      }
    });
    if (best) return best.node;
    // Match the drawn triangle, including its fill, in the same world coordinates
    // used for node hits so zoom, panning and content rotation remain consistent.
    return [...nodes].reverse().find((node) =>
      hitTriangle([worldX, worldY], collapsedMarkerPoints(node), Math.max(3 / viewport.scale, 1))
    ) || null;
  }

  function hitLeafLabelAt(worldPoint) {
    let best = null;
    leafLabelTargets.forEach((target) => {
      const labelSize = target.labelSize || settings.labelSize;
      const labelPadding = Math.max(labelSize * 1.1, 10 / viewport.scale);
      const labelHit = isRectangular
        ? pointInBox(worldPoint, target.box, Math.max(4 / viewport.scale, 2))
        : pointNearPolyline(worldPoint, target.labelSegment, labelPadding);
      const guideHit = settings.alignTips && distanceToSegment(worldPoint, target.guideFrom, target.guideTo) <= Math.max(7 / viewport.scale, 3);
      if (!labelHit && !guideHit) return;
      const distance = labelHit ? 0 : distanceToSegment(worldPoint, target.guideFrom, target.guideTo);
      if (!best || distance < best.distance) best = { target, distance };
    });
    return best?.target || null;
  }

  return { hitLeafLabelAt, hitLegendAt, hitNodeAt, hitScaleBarAt };
}
