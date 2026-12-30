import { useEffect, useRef } from "react";
import { legendDimensions } from "../../../model/legends.js";
import { anchoredViewport, returnedViewport, sameFrame, smallestScale } from "../../../model/viewAnchor.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";

// Where each tree tab (by its random id) was last shown, for coming back to it. Kept outside the
// component, which is taken down while a tab whose tree cannot be read is shown; it lasts until the app is closed.
const leftViews = new Map();
// Empty canvas (pixels) left around a fitted tree.
const fitMargin = 42;

// The tree position saved in a project's settings, or null.
function savedViewport(settings) {
  const { treeX: x, treeY: y, treeZoom: scale } = settings;
  if (![x, y, scale].every((value) => typeof value === "number" && Number.isFinite(value))) return null;
  // Large trees can be zoomed out further than others; here the tree is not laid out yet.
  return { scale: Math.max(0.0001, Math.min(8, scale)), x, y };
}

// Fitting, zooming and focusing the view, and converting screen to drawing coordinates.
export function useViewportFitting({
  autoFitKey, canvasRef, contentRotation, cx, cy, datasetTrackBaseRadius, datasetTrackSpan,
  focusedTipIdRef, getContentBounds, isRectangular, incomingLinkByChildId, isUnrooted, leafGap, leafLabelTargets, legends,
  nodes, onViewportChange, onViewportMove, radialLayoutScale, rectSlotCount, rectTop, rotateBoardPoint, scaleBarAtZoom, selectedTipId,
  setViewport, settings, showScale, viewHeight, viewKey, viewSizeMeasured = true, viewWidth, viewport
}) {
  const lastFitRef = useRef(null);

  function getExportBounds() {
    const bounds = getContentBounds();
    const margin = 32;
    const contentMaxX = bounds.maxX ?? bounds.minX + bounds.width;
    const contentMaxY = bounds.maxY ?? bounds.minY + bounds.height;
    const boxes = [{
      minX: bounds.minX * viewport.scale + viewport.x,
      minY: bounds.minY * viewport.scale + viewport.y,
      maxX: contentMaxX * viewport.scale + viewport.x,
      maxY: contentMaxY * viewport.scale + viewport.y
    }];
    legends.forEach((legend) => {
      const { width, height } = legendDimensions(legend);
      boxes.push({ minX: legend.x, minY: legend.y, maxX: legend.x + width, maxY: legend.y + height });
    });
    if (showScale) {
      boxes.push({ minX: 18, minY: 24, maxX: 32 + scaleBarAtZoom(viewport.scale).length, maxY: 62 });
    }
    const minX = arrayMin(boxes.map((box) => box.minX)) - margin;
    const minY = arrayMin(boxes.map((box) => box.minY)) - margin;
    const maxX = arrayMax(boxes.map((box) => box.maxX)) + margin;
    const maxY = arrayMax(boxes.map((box) => box.maxY)) + margin;
    return { minX, minY, width: Math.max(maxX - minX, 1), height: Math.max(maxY - minY, 1) };
  }

  function fitViewport(bounds = getContentBounds()) {
    const margin = fitMargin;
    if (!isRectangular && !isUnrooted) {
      const datasetRadius = datasetTrackBaseRadius + datasetTrackSpan + 12;
      const fitRadius = Math.max(1, datasetRadius * radialLayoutScale + 50);
      const fitScale = (0.95 * Math.min(viewWidth, viewHeight)) / (2 * fitRadius);
      const scale = Math.max(0.12, Math.min(3, fitScale));
      return {
        scale,
        x: viewWidth / 2 - cx * scale,
        y: viewHeight / 2 - cy * scale
      };
    }
    const shouldCenterFit = !isRectangular || Boolean(contentRotation);
    const fitScale = !shouldCenterFit
      ? Math.min((viewWidth - margin * 2) / bounds.width, 1)
      : Math.min((viewWidth - margin * 2) / bounds.width, (viewHeight - margin * 2) / bounds.height, 1.4);
    const scale = Math.max(0.12, Math.min(3, fitScale));
    const x = !shouldCenterFit
      ? (viewWidth - bounds.width * scale) / 2 - bounds.minX * scale
      : (viewWidth - bounds.width * scale) / 2 - bounds.minX * scale;
    const y = !shouldCenterFit
      ? margin - bounds.minY * scale
      : (viewHeight - bounds.height * scale) / 2 - bounds.minY * scale;
    return { scale, x, y };
  }

  function getTipFocusBounds(tipId) {
    const points = [];
    const addPoint = (point) => points.push(rotateBoardPoint(point));
    const addBox = (box) => {
      addPoint([box.left, box.top]);
      addPoint([box.right, box.bottom]);
    };
    const target = leafLabelTargets.find((item) => item.leaf.id === tipId);
    if (target) {
      addBox(target.box);
      addPoint(target.guideFrom);
      addPoint(target.guideTo);
    }
    const node = nodes.find((item) => item.id === tipId);
    if (node) addBox({ left: node.x - 12, top: node.y - 12, right: node.x + 12, bottom: node.y + 12 });
    const branch = incomingLinkByChildId.get(tipId);
    if (branch) {
      addPoint([branch.x1, branch.y1]);
      addPoint([branch.x2, branch.y2]);
    }
    if (!points.length) return null;
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const minX = arrayMin(xs);
    const minY = arrayMin(ys);
    const maxX = arrayMax(xs);
    const maxY = arrayMax(ys);
    const pad = Math.max(28, settings.labelSize * 2);
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      width: Math.max(maxX - minX + pad * 2, 1),
      height: Math.max(maxY - minY + pad * 2, 1)
    };
  }

  // A tree tab is first shown where the project put it ([view] x, y, zoom), else fitted; coming back
  // to it shows it as it was left. Another
  // layout fits it again. A repeated run for the same key changes nothing. Settings that stretch or
  // turn the tree keep the zoom and what is in the middle of the canvas (model/viewAnchor.js); all
  // others leave the view alone.
  // The viewport to move to is worked out while rendering, so the scene built in this same render
  // is painted there at once (`shownViewport`). Setting it only in the effect painted the scene
  // first at the old viewport, and then showed that picture shrunk or moved until a second paint.
  // Nothing is fitted before the canvas size is measured: a fit for the default size would be
  // drawn small first, and would use up the project's saved position.
  const fitKey = String(autoFitKey);
  const layoutScaleX = isRectangular || isUnrooted ? settings.layoutScaleX || 1 : radialLayoutScale;
  const frame = {
    cx,
    cy,
    rotation: contentRotation,
    scaleX: layoutScaleX,
    scaleY: isRectangular ? settings.layoutScaleY || 1 : layoutScaleX,
    rows: isRectangular ? { top: rectTop, gap: leafGap, count: rectSlotCount } : null
  };
  const lastFit = lastFitRef.current;
  const fitPending = !lastFit || lastFit.viewKey !== viewKey || lastFit.fitKey !== fitKey;
  const pendingViewport = fitPending && viewSizeMeasured
    ? (((!lastFit || lastFit.viewKey !== viewKey) && (leftViews.has(viewKey)
      ? returnedViewport(leftViews.get(viewKey), { fitKey, frame, width: viewWidth, height: viewHeight })
      : savedViewport(settings))) || fitViewport())
    : lastFit && !sameFrame(lastFit.frame, frame)
      ? anchoredViewport(viewport, lastFit.frame, frame, [viewWidth / 2, viewHeight / 2])
      : null;
  useEffect(() => {
    if (!pendingViewport) return;
    lastFitRef.current = { viewKey, fitKey, frame };
    setViewport(pendingViewport);
  }, [autoFitKey, viewKey, viewSizeMeasured, frame.rotation, frame.scaleX, frame.scaleY, frame.rows?.gap, frame.rows?.count]);
  const shownViewport = pendingViewport || viewport;

  useEffect(() => {
    if (viewSizeMeasured) leftViews.set(viewKey, { fitKey, frame, viewport: shownViewport, width: viewWidth, height: viewHeight });
  });

  useEffect(() => {
    onViewportMove?.(viewport);
  }, [viewport, onViewportMove]);

  useEffect(() => {
    if (!selectedTipId) {
      focusedTipIdRef.current = null;
      return;
    }
    if (focusedTipIdRef.current === selectedTipId) return;
    const bounds = getTipFocusBounds(selectedTipId);
    if (!bounds) return;
    focusedTipIdRef.current = selectedTipId;
    setViewport((current) => {
      const screenLeft = bounds.minX * current.scale + current.x;
      const screenRight = bounds.maxX * current.scale + current.x;
      const screenTop = bounds.minY * current.scale + current.y;
      const screenBottom = bounds.maxY * current.scale + current.y;
      const margin = 36;
      const visible = screenLeft >= margin && screenRight <= viewWidth - margin && screenTop >= margin && screenBottom <= viewHeight - margin;
      if (visible) return current;
      const scale = Math.max(0.12, Math.min(3, current.scale));
      return {
        scale,
        x: viewWidth / 2 - (bounds.minX + bounds.width / 2) * scale,
        y: viewHeight / 2 - (bounds.minY + bounds.height / 2) * scale
      };
    });
  }, [selectedTipId, leafLabelTargets, nodes, incomingLinkByChildId, viewWidth, viewHeight, contentRotation, settings.labelSize]);

  useEffect(() => {
    onViewportChange?.(viewport.scale);
  }, [viewport.scale, onViewportChange]);

  function zoomViewport(multiplier, center = [viewWidth / 2, viewHeight / 2]) {
    setViewport((value) => {
      const wanted = value.scale * multiplier;
      // Measuring the tree takes a while on large ones: only where the limit matters.
      const smallest = wanted < 0.12 ? smallestScale(getContentBounds(), viewWidth - 2 * fitMargin, viewHeight - 2 * fitMargin) : 0;
      const scale = Math.max(smallest, Math.min(8, wanted));
      const worldX = (center[0] - value.x) / value.scale;
      const worldY = (center[1] - value.y) / value.scale;
      return {
        scale,
        x: center[0] - worldX * scale,
        y: center[1] - worldY * scale
      };
    });
  }

  function canvasPoint(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * viewWidth,
      ((event.clientY - rect.top) / rect.height) * viewHeight
    ];
  }

  function screenToWorld(point) {
    return rotateBoardPoint([(point[0] - viewport.x) / viewport.scale, (point[1] - viewport.y) / viewport.scale], -contentRotation);
  }

  return { canvasPoint, fitViewport, getExportBounds, screenToWorld, shownViewport, zoomViewport };
}
