import { collectLeaves } from "../../../model/tree.js";
import { slantedCollapsedMarkerPositions } from "../../../slantedLayout.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";

// The triangle shape of each collapsed clade.
export function useCollapsedMarkers({
  currentRadialLeafAngularGap, cx, cy, geometryPoint, geometryPositions, isRectangular, isSlanted,
  incomingLinkByChildId, isUnrooted, leafGap, nodeMeta, positions, radialDirection, radialLayoutScale, radialPoint,
  radialRadiusForPos, rectLeft, rectPoint, rectTop, settings, transformAroundCenter
}) {
  function collapsedMarkerPoints(node) {
    const meta = nodeMeta.get(node.id);
    const snapshot = meta?.node.collapsedSnapshot;
    if (!snapshot) return null;
    if (isSlanted) {
      // The triangle runs from the collapsed node to the slots it occupies on
      // the leaf line. Use the visible tree's slots; expanded geometry has a
      // different root angle and cannot be translated onto a collapsed layout
      // without introducing bends and unequal bases.
      return slantedCollapsedMarkerPositions(positions.get(node.id)).map(rectPoint);
    }
    const leafPoints = collectLeaves(snapshot)
      .map((leaf) => {
        const pos = geometryPositions.get(leaf.id);
        if (!pos) return null;
        const axisValue = settings.useBranchLengths ? pos.distance || 0 : pos.depth || 0;
        return {
          pos,
          axisValue,
          point: geometryPoint(pos)
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.axisValue - b.axisValue);
    if (!leafPoints.length) return null;
    const geometryNodePos = geometryPositions.get(node.id);
    const geometryNodePoint = geometryNodePos ? geometryPoint(geometryNodePos) : [node.x, node.y];
    const translate = ([x, y]) => [node.x + x - geometryNodePoint[0], node.y + y - geometryNodePoint[1]];
    const shortest = translate(leafPoints[0].point);
    const longest = translate(leafPoints[leafPoints.length - 1].point);
    if (Math.hypot(shortest[0] - longest[0], shortest[1] - longest[1]) < 2) {
      let direction;
      if (isRectangular) {
        direction = [settings.invertTree ? -1 : 1, 0];
      } else {
        const length = Math.max(Math.hypot(node.x - cx, node.y - cy), 0.000001);
        direction = [(node.x - cx) / length, (node.y - cy) / length];
      }
      const normal = [-direction[1], direction[0]];
      const size = Math.max(13, settings.labelSize * 1.35);
      const baseCenter = [node.x + direction[0] * (size + 13), node.y + direction[1] * (size + 13)];
      const baseHalf = size * 0.56;
      return [
        [node.x, node.y],
        [baseCenter[0] + normal[0] * baseHalf, baseCenter[1] + normal[1] * baseHalf],
        [baseCenter[0] - normal[0] * baseHalf, baseCenter[1] - normal[1] * baseHalf]
      ];
    }
    if (isRectangular) {
      const rowHeight = Math.abs(
        transformAroundCenter([rectLeft, rectTop + leafGap], 0, settings.layoutScaleX, settings.layoutScaleY)[1] -
          transformAroundCenter([rectLeft, rectTop], 0, settings.layoutScaleX, settings.layoutScaleY)[1]
      ) || leafGap;
      if (settings.collapsedStyle === "isosceles") {
        const directionX = settings.invertTree ? -1 : 1;
        const branchHeights = leafPoints
          .map(({ point }) => {
            const [x] = translate(point);
            return (x - node.x) * directionX;
          })
          .filter((height) => Number.isFinite(height) && height > 0.5);
        const averageHeight = branchHeights.length
          ? branchHeights.reduce((sum, height) => sum + height, 0) / branchHeights.length
          : Math.max(13, settings.labelSize * 1.35);
        const baseX = node.x + directionX * averageHeight;
        return [
          [node.x, node.y],
          [baseX, node.y - rowHeight],
          [baseX, node.y + rowHeight]
        ];
      }
      const topY = node.y - rowHeight;
      const bottomY = node.y + rowHeight;
      const leftX = Math.min(shortest[0], longest[0]);
      const rightX = Math.max(shortest[0], longest[0]);
      return [
        [node.x, node.y],
        [leftX, topY],
        [rightX, bottomY]
      ];
    }
    const nodePos = positions.get(node.id);
    const incoming = incomingLinkByChildId.get(node.id);
    const incomingStart = incoming?.kind === "radial" && incoming.hasArc && incoming.arcPoints?.length
      ? incoming.arcPoints[incoming.arcPoints.length - 1]
      : incoming
        ? [incoming.x1, incoming.y1]
        : null;
    let dirX;
    let dirY;
    if (!isUnrooted && nodePos) {
      [dirX, dirY] = radialDirection(radialPoint(nodePos, 0));
    } else {
      dirX = incomingStart ? node.x - incomingStart[0] : node.x - cx;
      dirY = incomingStart ? node.y - incomingStart[1] : node.y - cy;
    }
    let dirLength = Math.hypot(dirX, dirY);
    if (dirLength < 0.000001) {
      const posAngle = nodePos?.angle ?? 0;
      dirX = Math.cos(posAngle);
      dirY = Math.sin(posAngle);
      dirLength = 1;
    }
    dirX /= dirLength;
    dirY /= dirLength;
    const normalX = -dirY;
    const normalY = dirX;
    const projected = leafPoints
      .map(({ point }) => {
        const [x, y] = translate(point);
        const dx = x - node.x;
        const dy = y - node.y;
        return {
          axis: dx * dirX + dy * dirY,
          side: dx * normalX + dy * normalY
        };
      })
      .filter(({ axis }) => Number.isFinite(axis) && axis > 0.5)
      .sort((a, b) => a.axis - b.axis);
    const radialAxes = !isUnrooted && geometryNodePos
      ? leafPoints
          .map(({ pos }) => (radialRadiusForPos(pos) - radialRadiusForPos(geometryNodePos)) * radialLayoutScale)
          .filter((axis) => Number.isFinite(axis) && axis > 0.5)
          .sort((a, b) => a - b)
      : [];
    const axisValues = radialAxes.length ? radialAxes : projected.map((item) => item.axis);
    if (!axisValues.length) {
      const size = Math.max(10, settings.labelSize * 1.1);
      return [
        [node.x, node.y],
        [node.x + dirX * size * 1.8 + normalX * size * 0.5, node.y + dirY * size * 1.8 + normalY * size * 0.5],
        [node.x + dirX * size * 1.8 - normalX * size * 0.5, node.y + dirY * size * 1.8 - normalY * size * 0.5]
      ];
    }
    const closestAxis = axisValues[0];
    const farthestAxis = axisValues[axisValues.length - 1];
    const sideValues = projected.map((item) => item.side).filter(Number.isFinite);
    const sideSpan = sideValues.length ? arrayMax(sideValues) - arrayMin(sideValues) : 0;
    const widthBase = Math.max(7, settings.labelSize * (isUnrooted ? 0.95 : 1.2));
    const markerRadius = Math.max(1, Math.hypot(node.x - cx, node.y - cy) + Math.max(closestAxis, farthestAxis));
    const slotSpan = Math.max(1, nodePos?.slotSpan || 1);
    const slotHalfWidth = isUnrooted
      ? Math.max(3, widthBase * 1.15)
      : Math.max(2, markerRadius * Math.tan((currentRadialLeafAngularGap() * slotSpan) / 2) * 0.92);
    const halfWidth = Math.max(2, Math.min(sideSpan ? sideSpan / 2 : widthBase, widthBase, slotHalfWidth, farthestAxis * 0.5));
    const startAxis = Math.max(closestAxis, Math.min(farthestAxis, halfWidth * 0.85));
    const endAxis = Math.max(farthestAxis, startAxis + Math.max(6, settings.labelSize * 0.6));
    if (settings.collapsedStyle === "isosceles") {
      const averageHeight = axisValues.reduce((sum, axis) => sum + axis, 0) / axisValues.length;
      return [
        [node.x, node.y],
        [node.x + dirX * averageHeight + normalX * halfWidth, node.y + dirY * averageHeight + normalY * halfWidth],
        [node.x + dirX * averageHeight - normalX * halfWidth, node.y + dirY * averageHeight - normalY * halfWidth]
      ];
    }
    return [
      [node.x, node.y],
      [node.x + dirX * startAxis + normalX * halfWidth, node.y + dirY * startAxis + normalY * halfWidth],
      [node.x + dirX * endAxis - normalX * halfWidth, node.y + dirY * endAxis - normalY * halfWidth]
    ];
  }

  return { collapsedMarkerPoints };
}
