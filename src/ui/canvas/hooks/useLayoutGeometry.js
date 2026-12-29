import { useMemo } from "react";
import { assignPolar, assignUnrooted } from "../../../layout/radial.js";
import { assignRectangular } from "../../../slantedLayout.js";
import { datasetTrackPixelSpan, usualRowGap } from "../../../datasets/tracks.js";
import { expandCollapsedGeometryTree } from "../../../model/tree.js";
import { arrayMax } from "../../../utils/numbers.js";
import { timeAxisShown } from "../../../model/timeAxis.js";

// Node positions and sizes for the current layout, before any drawing.
export function useLayoutGeometry({ datasets, settings, tree, zoom }) {
  const cx = 430;

  const cy = 345;

  const geometryTree = useMemo(() => expandCollapsedGeometryTree(tree), [tree]);

  const radial = useMemo(() => assignPolar(tree, settings), [tree, settings.radialArc, settings.radialRotation, settings.radialClockwise]);

  const isSlanted = settings.layout === "rectangular" && settings.rectangularLayoutStyle === "slanted";

  // The time axis replaces the scale bar while it is shown.
  const showScale = settings.showScale && !isSlanted && !timeAxisShown(settings);

  const rectangular = useMemo(() => assignRectangular(tree, isSlanted), [tree, isSlanted]);

  const unrooted = useMemo(() => assignUnrooted(tree), [tree]);

  const radialGeometry = useMemo(() => assignPolar(geometryTree, settings), [geometryTree, settings.radialArc, settings.radialRotation, settings.radialClockwise]);

  const rectangularGeometry = useMemo(() => assignRectangular(geometryTree, isSlanted), [geometryTree, isSlanted]);

  const unrootedGeometry = useMemo(() => assignUnrooted(geometryTree), [geometryTree]);

  const layout = settings.layout;

  const isRectangular = layout === "rectangular";

  const isUnrooted = layout === "unrooted";

  const leaves = isRectangular ? rectangular.leaves : isUnrooted ? unrooted.leaves : radial.leaves;

  const positions = isRectangular ? rectangular.positions : isUnrooted ? unrooted.positions : radial.positions;

  const geometryPositions = isRectangular ? rectangularGeometry.positions : isUnrooted ? unrootedGeometry.positions : radialGeometry.positions;

  // Datasets attached to tip labels take no room in the aligned track column.
  const attachEnabled = !isUnrooted && !(isRectangular && settings.invertTree);

  // Only another tree or layout is fitted to the canvas again. Settings, datasets and the window size
  // keep the user's zoom (useViewportFitting, useCanvasResize).
  const autoFitKey = [tree.id, layout].join("|");

  const maxDistance = Math.max(arrayMax([...geometryPositions.values()].map((value) => settings.useBranchLengths ? value.distance || 0 : value.depth || 0)), 0.000001);

  const maxDepth = Math.max(arrayMax([...geometryPositions.values()].map((value) => value.depth)), 1);

  const radialOuter = (isUnrooted ? 238 : 340) * zoom;

  const radialInner = 28;

  const outer = radialInner + radialOuter;

  const rectLeft = 62;

  const rectTop = 66;

  const rectWidth = 430 * zoom;

  const rectangularLeafGap = usualRowGap(settings.labelSize);

  const rectSlotCount = rectangular.slotCount || rectangular.leaves.length || 1;

  const geometryRectSlotCount = rectangularGeometry.slotCount || rectangularGeometry.leaves.length || 1;

  const rectHeight = Math.max(590, (rectSlotCount - 1) * rectangularLeafGap);

  const geometryRectHeight = Math.max(590, (geometryRectSlotCount - 1) * rectangularLeafGap);

  const rectLabelX = 610;

  const invertedRectLabelX = 44;

  const leafGap = rectHeight / Math.max(rectSlotCount - 1, 1);

  const geometryLeafGap = geometryRectHeight / Math.max(geometryRectSlotCount - 1, 1);

  // The height a row of the dataset tracks may take. Rows closer than normal (a vertical scaling
  // factor below 1) make the tracks lower, or they would cover each other; rows further apart do
  // not make them higher.
  const rowGap = isRectangular ? leafGap * Math.min(1, settings.layoutScaleY || 1) : leafGap;

  const datasetTrackSpan = datasetTrackPixelSpan(datasets, settings.ringGap, rowGap, attachEnabled);

  const unrootedExtent = useMemo(() => {
    if (!unrooted.positions.size) return 1;
    return Math.max(
      arrayMax([...unrooted.positions.values()].flatMap((pos) => [Math.abs(pos.x || 0), Math.abs(pos.y || 0)])),
      0.000001
    );
  }, [unrooted]);

  const unrootedScale = (radialOuter * 0.96) / unrootedExtent;

  const geometryUnrootedExtent = useMemo(() => {
    if (!unrootedGeometry.positions.size) return 1;
    return Math.max(
      arrayMax([...unrootedGeometry.positions.values()].flatMap((pos) => [Math.abs(pos.x || 0), Math.abs(pos.y || 0)])),
      0.000001
    );
  }, [unrootedGeometry]);

  const geometryUnrootedScale = (radialOuter * 0.96) / geometryUnrootedExtent;

  const contentRotation = (settings.boardRotation || 0) + (isRectangular ? settings.rectangularRotation || 0 : 0);

  const radialLayoutScale = Math.max((settings.layoutScaleX || 1) * (isRectangular || isUnrooted ? 1 : 2), 0.000001);

  return {
    autoFitKey, contentRotation, cx, cy, datasetTrackSpan, geometryLeafGap, geometryPositions,
    geometryRectSlotCount, geometryUnrootedScale, invertedRectLabelX, isRectangular, isSlanted,
    isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance, outer, positions, radialInner,
    radialLayoutScale, radialOuter, rectHeight, rectLabelX, rectLeft, rectSlotCount, rectTop,
    rectWidth, rowGap, showScale, unrootedScale
  };
}
