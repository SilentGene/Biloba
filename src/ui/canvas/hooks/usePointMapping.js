import { useMemo } from "react";
import { polar, radialLeafAngularGap } from "../../../layout/radial.js";

// Turning layout positions into canvas points for each layout. The functions only change when the
// layout does, so what is built from them can be memoised.
export function usePointMapping({
  contentRotation, cx, cy, geometryLeafGap, geometryRectSlotCount, geometryUnrootedScale,
  isRectangular, isRooted, isSlanted, isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance,
  positions, radialInner, radialLayoutScale, radialOuter, rectHeight, rectLeft, rectSlotCount, rectTop,
  rectWidth, settings, tree, unrootedScale
}) {
  return useMemo(() => createPointMapping({
    contentRotation, cx, cy, geometryLeafGap, geometryRectSlotCount, geometryUnrootedScale,
    isRectangular, isRooted, isSlanted, isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance,
    positions, radialInner, radialLayoutScale, radialOuter, rectHeight, rectLeft, rectSlotCount, rectTop,
    rectWidth, settings, tree, unrootedScale
  }), [
    contentRotation, cx, cy, geometryLeafGap, geometryRectSlotCount, geometryUnrootedScale,
    isRectangular, isRooted, isSlanted, isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance,
    positions, radialInner, radialLayoutScale, radialOuter, rectHeight, rectLeft, rectSlotCount, rectTop,
    rectWidth, settings, tree, unrootedScale
  ]);
}

export function createPointMapping({
  contentRotation, cx, cy, geometryLeafGap, geometryRectSlotCount, geometryUnrootedScale,
  isRectangular, isRooted, isSlanted, isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance,
  positions, radialInner, radialLayoutScale, radialOuter, rectHeight, rectLeft, rectSlotCount, rectTop,
  rectWidth, settings, tree, unrootedScale
}) {
  function transformAroundCenter([x, y], rotation = 0, scaleX = 1, scaleY = 1) {
    const radians = rotation * (Math.PI / 180);
    const dx = (x - cx) * scaleX;
    const dy = (y - cy) * scaleY;
    return [
      cx + dx * Math.cos(radians) - dy * Math.sin(radians),
      cy + dx * Math.sin(radians) + dy * Math.cos(radians)
    ];
  }

  function rotateBoardPoint([x, y], rotation = contentRotation) {
    if (!rotation) return [x, y];
    const radians = rotation * (Math.PI / 180);
    const dx = x - cx;
    const dy = y - cy;
    return [
      cx + dx * Math.cos(radians) - dy * Math.sin(radians),
      cy + dx * Math.sin(radians) + dy * Math.cos(radians)
    ];
  }

  function radialPoint(pos, labelOffset = 0) {
    return radialPointAt(pos, pos.angle, labelOffset);
  }

  function radialRadiusForPos(pos, labelOffset = 0) {
    if (!isUnrooted && pos.depth === 0) return Math.max(0, labelOffset);
    const distanceValue = settings.useBranchLengths ? pos.distance || 0 : pos.depth || 0;
    const radiusByDistance = radialInner + (distanceValue / maxDistance) * radialOuter + labelOffset;
    const radiusByDepth = radialInner + (pos.depth / maxDepth) * radialOuter + labelOffset;
    return layout === "unrooted" ? Math.max(radiusByDistance, radiusByDepth * 0.55) : radiusByDistance;
  }

  function radialPointAt(pos, angle, labelOffset = 0) {
    const radius = radialRadiusForPos(pos, labelOffset);
    return transformAroundCenter(polar(cx, cy, radius, angle), 0, radialLayoutScale, radialLayoutScale);
  }

  function radialPointAtRadius(radius, angle) {
    return transformAroundCenter(polar(cx, cy, radius, angle), 0, radialLayoutScale, radialLayoutScale);
  }

  function radialDirection(point) {
    const dx = point[0] - cx;
    const dy = point[1] - cy;
    const length = Math.hypot(dx, dy) || 1;
    return [dx / length, dy / length];
  }

  function currentRadialLeafAngularGap() {
    return radialLeafAngularGap(leaves.map((leaf) => positions.get(leaf.id)?.angle), settings.radialArc);
  }

  function normalizeAngleDelta(startAngle, endAngle) {
    let delta = endAngle - startAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return delta;
  }

  function radialArcPoints(pos, startAngle, endAngle) {
    const delta = normalizeAngleDelta(startAngle, endAngle);
    const steps = Math.max(6, Math.ceil(Math.abs(delta) / (Math.PI / 36)));
    return Array.from({ length: steps + 1 }, (_, index) => (
      radialPointAt(pos, startAngle + (delta * index) / steps)
    ));
  }

  function radialArcPointsAlong(pos, startAngle, endAngle) {
    const delta = endAngle - startAngle;
    const steps = Math.max(6, Math.ceil(Math.abs(delta) / (Math.PI / 36)));
    return Array.from({ length: steps + 1 }, (_, index) => (
      radialPointAt(pos, startAngle + (delta * index) / steps)
    ));
  }

  function rectPointWith(pos, leafCount, gap) {
    const distanceValue = settings.useBranchLengths
      ? pos.distance || 0
      : (pos.isLeaf ? maxDistance : pos.depth || 0);
    const distanceRatio = isSlanted ? pos.slantedRatio : distanceValue / maxDistance;
    const x = settings.invertTree ? rectLeft + (1 - distanceRatio) * rectWidth : rectLeft + distanceRatio * rectWidth;
    const leafIndex = pos.leafIndex;
    const y = rectTop + leafIndex * gap;
    return transformAroundCenter([x, y], 0, settings.layoutScaleX, settings.layoutScaleY);
  }

  function rectPoint(pos) {
    return rectPointWith(pos, rectSlotCount, leafGap);
  }

  function unrootedPoint(pos) {
    const styleScale = settings.unrootedStyle === "daylight" ? 1.12 : 1;
    return transformAroundCenter(
      [cx + (pos.x || 0) * unrootedScale * styleScale, cy + (pos.y || 0) * unrootedScale * styleScale],
      settings.unrootedRotation,
      settings.layoutScaleX,
      settings.layoutScaleX
    );
  }

  function geometryPoint(pos) {
    if (isRectangular) return rectPointWith(pos, geometryRectSlotCount, geometryLeafGap);
    if (isUnrooted) {
      const styleScale = settings.unrootedStyle === "daylight" ? 1.12 : 1;
      return transformAroundCenter(
        [cx + (pos.x || 0) * geometryUnrootedScale * styleScale, cy + (pos.y || 0) * geometryUnrootedScale * styleScale],
        settings.unrootedRotation,
        settings.layoutScaleX,
        settings.layoutScaleX
      );
    }
    return radialPoint(pos);
  }

  function nodePoint(pos) {
    if (isRectangular) return rectPoint(pos);
    if (isUnrooted) return unrootedPoint(pos);
    return radialPoint(pos);
  }

  function rectangularAncestorBranch() {
    if (!isRectangular || !isRooted || settings.showRootBranch === false) return null;
    const rootPos = positions.get(tree.id);
    if (!rootPos) return null;
    const leafIndex = rootPos.leafIndex;
    const y = rectTop + leafIndex * leafGap;
    const stubLength = Math.max(22, settings.labelSize * 1.8);
    const rootX = settings.invertTree ? rectLeft + rectWidth : rectLeft;
    const startX = settings.invertTree ? rootX + stubLength : rootX - stubLength;
    const start = transformAroundCenter([startX, y], 0, settings.layoutScaleX, settings.layoutScaleY);
    const end = transformAroundCenter([rootX, y], 0, settings.layoutScaleX, settings.layoutScaleY);
    return { start, end };
  }

  // The heights the first and the last row are drawn at: what is placed above or below all tips
  // (track titles, scale bars) starts from these, as rectTop and rectHeight are before the scaling.
  const [rowsTop, rowsBottom] = [rectTop, rectTop + rectHeight].map((y) => (
    isRectangular ? transformAroundCenter([rectLeft, y], 0, settings.layoutScaleX, settings.layoutScaleY)[1] : y
  ));

  return {
    currentRadialLeafAngularGap, geometryPoint, nodePoint, radialArcPointsAlong, radialDirection,
    radialPoint, radialPointAtRadius, radialRadiusForPos, rectPoint, rectangularAncestorBranch,
    rotateBoardPoint, rowsBottom, rowsTop, transformAroundCenter, unrootedPoint
  };
}
