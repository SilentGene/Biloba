import { useMemo } from "react";
import { circularAxisGeometry, rectangularAxisGeometry, timeAxisScale, timeAxisShown } from "../../../model/timeAxis.js";
import { timescaleBlocks } from "../../../datasets/timescale.js";

const noTimescales = [];

// The time axis and grid of the shown tree (model/timeAxis.js), or null when they are not drawn.
// Used both to draw them and to fit them in the window and in exports.
// extraAge: how far node bars reach past the root, in branch length units.
export function useTimeAxis({
  currentRadialLeafAngularGap, isRectangular, isUnrooted, leafGap, leaves, maxDistance, positions,
  radialInner, radialOuter, radialPointAtRadius, rectLeft, rectPoint, rectTop, rectWidth, settings, timeTree,
  extraAge = 0, timescales = noTimescales
}) {
  const timeMode = Boolean(timeTree?.active);
  const scale = timeMode ? timeTree.scale : null;
  const {
    layout, radialClockwise, timeAxisDecimals, timeAxisFontSize, timeAxisInterval,
    timeAxisMinorTicks, timeAxisPosition, timeAxisTitle, timeUnit
  } = settings;
  const shown = timeAxisShown(settings) && !isUnrooted;

  const axis = useMemo(() => (shown
    ? timeAxisScale({
      height: maxDistance,
      timeMode,
      scale,
      extraAge,
      settings: { timeAxisInterval, timeAxisMinorTicks, timeAxisDecimals, timeAxisTitle, timeUnit }
    })
    : null), [extraAge, maxDistance, scale, shown, timeAxisDecimals, timeAxisInterval, timeAxisMinorTicks, timeAxisTitle, timeMode, timeUnit]);

  return useMemo(() => {
    if (!axis) return null;
    const axisSettings = { timeAxisFontSize, timeAxisPosition };
    const blocks = timescaleBlocks(timescales);
    if (isRectangular) {
      // The rows of the first and last tip (a running min/max: trees can have 100,000 tips).
      let firstRow = Infinity;
      let lastRow = -Infinity;
      leaves.forEach((leaf) => {
        const row = positions.get(leaf.id)?.leafIndex;
        if (!Number.isFinite(row)) return;
        if (row < firstRow) firstRow = row;
        if (row > lastRow) lastRow = row;
      });
      if (firstRow === Infinity) return null;
      const rowY = (leafIndex) => rectPoint({ distance: 0, leafIndex, isLeaf: false, depth: 0 })[1];
      return rectangularAxisGeometry({
        axis,
        xForDistance: (distance) => rectPoint({ distance, leafIndex: firstRow, isLeaf: false, depth: 0 })[0],
        topY: Math.min(rowY(firstRow), rowY(lastRow)),
        bottomY: Math.max(rowY(firstRow), rowY(lastRow)),
        leafGap: leafGap * (settings.layoutScaleY || 1),
        settings: axisSettings,
        timescales: blocks
      });
    }
    const shownLeaves = leaves.filter((leaf) => !leaf.collapsed && Number.isFinite(positions.get(leaf.id)?.angle));
    const tipLeaves = shownLeaves.length ? shownLeaves : leaves.filter((leaf) => Number.isFinite(positions.get(leaf.id)?.angle));
    if (!tipLeaves.length) return null;
    const firstAngle = positions.get(tipLeaves[0].id).angle;
    const lastAngle = positions.get(tipLeaves[tipLeaves.length - 1].id).angle;
    return circularAxisGeometry({
      axis,
      radiusForDistance: (distance) => radialInner + (distance / maxDistance) * radialOuter,
      pointAt: radialPointAtRadius,
      firstAngle,
      lastAngle,
      leafGap: currentRadialLeafAngularGap(),
      direction: radialClockwise ? 1 : -1,
      fullCircle: Number(settings.radialArc) >= 360,
      settings: axisSettings,
      timescales: blocks
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the point mapping functions change with the values listed
  }, [axis, isRectangular, layout, leafGap, leaves, maxDistance, positions, radialClockwise, radialInner, radialOuter, rectLeft, rectTop, rectWidth, settings.layoutScaleX, settings.layoutScaleY, settings.invertTree, settings.radialArc, settings.radialRotation, timeAxisFontSize, timeAxisPosition, timescales]);
}
