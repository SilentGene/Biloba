import { useEffect, useMemo, useRef } from "react";
import { DropOverlay } from "../DropOverlay.jsx";
import { LegendSelectionFrame } from "./overlays/LegendSelectionFrame.jsx";
import { ScaleBarMenu } from "./overlays/ScaleBarMenu.jsx";
import { NodeTooltip } from "./overlays/NodeTooltip.jsx";
import { NodeActionMenu } from "./overlays/NodeActionMenu.jsx";
import { CanvasContext } from "./CanvasContext.js";
import { useCanvasViewState } from "./hooks/useCanvasViewState.js";
import { useLayoutGeometry } from "./hooks/useLayoutGeometry.js";
import { usePointMapping } from "./hooks/usePointMapping.js";
import { useTreeLinks } from "./hooks/useTreeLinks.js";
import { useCanvasMeta } from "./hooks/useCanvasMeta.js";
import { useStyleLookup } from "./hooks/useStyleLookup.js";
import { useBranchLabelPlacement } from "./hooks/useBranchLabelPlacement.js";
import { useCollapsedMarkers } from "./hooks/useCollapsedMarkers.js";
import { useLeafLabelLayout } from "./hooks/useLeafLabelLayout.js";
import { useCanvasResize } from "./hooks/useCanvasResize.js";
import { useFloatingPanels } from "./hooks/useFloatingPanels.js";
import { useContentBounds } from "./hooks/useContentBounds.js";
import { useViewportFitting } from "./hooks/useViewportFitting.js";
import { useHitTesting } from "./hooks/useHitTesting.js";
import { usePointerInteraction } from "./hooks/usePointerInteraction.js";
import { useCanvasMenus } from "./hooks/useCanvasMenus.js";
import { useSceneRenderer } from "./hooks/useSceneRenderer.js";
import { useTimeAxis } from "./hooks/useTimeAxis.js";
import { useNodeBars } from "./hooks/useNodeBars.js";
import { useLanguage } from "../../i18n.jsx";
import { keepLegendInView } from "../../model/legends.js";
import { scaleBarForZoom } from "../../model/scaleBar.js";

const noDatasets = [];
const noLegends = [];

export function TreeCanvas({
  cladeAnnotations = [],
  refEl,
  tree,
  datasets: shownDatasets = noDatasets,
  settings,
  coloredRanges = [],
  branchStyles = [],
  labelStyles = [],
  nodeStyles = [],
  legends: storedLegends = noLegends,
  notes = "",
  selectedTipId = null,
  searchLeafIds,
  showAllTipLabels = false,
  zoom,
  isRooted = false,
  // The tree's node ages and how they are shown (useTreeData's timeTree), or null.
  timeTree = null,
  viewKey,
  onViewportChange,
  onViewportMove,
  onDatasetDrop,
  onNodeMenuAction,
  onStatus,
  onError,
  onScaleBarValueChange,
  onLegendChange,
  onLegendSelect,
  onLegendOpen,
  onLegendDelete,
  onDatasetSelect
}) {
  const { t } = useLanguage();
  // Timescales are drawn with the time axis; every other shown dataset is a track or style.
  const { datasets, timescales } = useMemo(() => ({
    datasets: shownDatasets.filter((dataset) => dataset.type !== "TIMESCALE"),
    timescales: shownDatasets.filter((dataset) => dataset.type === "TIMESCALE")
  }), [shownDatasets]);
  const {
    activeNodeSubmenu, canvasRef, canvasWrapRef, dragDepthRef, focusedLegend, focusedLegendMetrics,
    focusedTipIdRef, hoveredLeafId, hoveredLegendId, hoveredNodeId, hoveredScaleBar,
    isDatasetDragActive, legendDragRef, legends, nodeMenu, nodeMenuPosition, nodeMenuRef, panRef,
    placeFloatingPanel, pointerStartRef, previousViewSizeRef, resizeFrameRef, scaleMenu,
    setActiveNodeSubmenu, setDatasetDragActive, setFocusedLegendId, setHoveredLeafId,
    setHoveredLegendId, setHoveredNodeId, setHoveredScaleBar, setNodeMenu, setNodeMenuPosition,
    setScaleMenu, setTooltip, setTooltipPosition, setViewSize, setViewport, tooltip, tooltipPosition,
    tooltipRef, viewHeight, viewSizeMeasured, viewWidth, viewport
  } = useCanvasViewState({ legends: storedLegends });

  const {
    autoFitKey, contentRotation, cx, cy, datasetTrackSpan, geometryLeafGap, geometryPositions,
    geometryRectSlotCount, geometryUnrootedScale, invertedRectLabelX, isRectangular, isSlanted,
    isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance, outer, positions, radialInner,
    radialLayoutScale, radialOuter, rectHeight, rectLabelX, rectLeft, rectSlotCount, rectTop,
    rectWidth, rowGap, showScale, unrootedScale
  } = useLayoutGeometry({ datasets, settings, tree, zoom });

  const {
    currentRadialLeafAngularGap, geometryPoint, nodePoint, radialArcPointsAlong, radialDirection,
    radialPoint, radialPointAtRadius, radialRadiusForPos, rectPoint, rectangularAncestorBranch,
    rotateBoardPoint, rowsBottom, rowsTop, transformAroundCenter, unrootedPoint
  } = usePointMapping({
    contentRotation, cx, cy, geometryLeafGap, geometryRectSlotCount, geometryUnrootedScale,
    isRectangular, isRooted, isSlanted, isUnrooted, layout, leafGap, leaves, maxDepth, maxDistance,
    positions, radialInner, radialLayoutScale, radialOuter, rectHeight, rectLeft, rectSlotCount, rectTop,
    rectWidth, settings, tree, unrootedScale
  });

  const { incomingLinkByChildId, links, nodes } = useTreeLinks({
    isRectangular, isSlanted, isUnrooted, leafGap, nodePoint, positions, radialArcPointsAlong,
    radialPointAtRadius, radialRadiusForPos, rectPoint, settings, tree, unrootedPoint
  });

  const {
    highlightedIds, highlightedLeafIds, hoveredMeta, hoveredTriangleMeta, menuMeta, menuTitle,
    fixedScaleBarValue, nodeMeta, rectAlignedLabelX, scaleBarPixelsPerUnit, selectedTipIds, tooltipCladeName,
    tooltipIsTip, tooltipMeta, tooltipTitle, visibleLabelEvery
  } = useCanvasMeta({
    cladeAnnotations, hoveredLeafId, hoveredNodeId, invertedRectLabelX, isRectangular, isUnrooted,
    layout, leaves, maxDistance, nodeMenu, positions, radialLayoutScale, radialOuter, rectLabelX, rectPoint, rectWidth,
    scaleMenu, selectedTipId, settings, showAllTipLabels, tree, unrootedScale
  });
  const scaleBarAtZoom = (zoomScale) => scaleBarForZoom({ pixelsPerUnit: scaleBarPixelsPerUnit, zoom: zoomScale, value: fixedScaleBarValue });

  const { extraAge, nodeBars } = useNodeBars({
    isRectangular, isUnrooted, maxDistance, nodeMeta, nodes, positions, radialInner, radialOuter,
    radialPointAtRadius, rectLeft, rectPoint, rectWidth, settings, timeTree
  });

  const timeAxis = useTimeAxis({
    currentRadialLeafAngularGap, extraAge, isRectangular, isUnrooted, leafGap, leaves, maxDistance,
    positions, radialInner, radialOuter, radialPointAtRadius, rectLeft, rectPoint, rectTop, rectWidth,
    settings, timeTree, timescales
  });

  const {
    branchStyleForLink, datasetTrackBaseRadius, explicitNodeStyleForNode, labelRadius,
    labelStyleForNode, nodeLabelValue, shouldDrawNodeLabel
  } = useStyleLookup({ branchStyles, labelStyles, leaves, nodeMeta, nodeStyles, nodeValueContext: timeTree?.nodeValueContext, outer, radialLayoutScale, settings });

  const { branchLabelAnchor, branchLabelTextPlacement, incomingBranchOneThirdPoint, nodeSymbolStyle } = useBranchLabelPlacement({ cx, cy, explicitNodeStyleForNode, incomingLinkByChildId, nodes, settings });

  const { collapsedMarkerPoints } = useCollapsedMarkers({
    currentRadialLeafAngularGap, cx, cy, geometryPoint, geometryPositions, isRectangular, isSlanted,
    incomingLinkByChildId, isUnrooted, leafGap, nodeMeta, positions, radialDirection, radialLayoutScale,
    radialPoint, radialRadiusForPos, rectLeft, rectPoint, rectTop, settings, transformAroundCenter
  });

  const { cladeLabelBounds, leafLabelGeometry, leafLabelTargets, rectDatasetStartX } = useLeafLabelLayout({
    cx, cy, highlightedIds, hoveredMeta, incomingLinkByChildId, isRectangular, isUnrooted, labelRadius,
    labelStyleForNode, leaves, maxDistance, positions, radialDirection, radialPoint, radialPointAtRadius,
    rectAlignedLabelX, rectPoint, selectedTipId, settings, unrootedPoint, unrootedScale,
    visibleLabelEvery
  });

  useCanvasResize({
    canvasRef, previousViewSizeRef, resizeFrameRef, setViewSize, setViewport
  });

  useFloatingPanels({
    activeNodeSubmenu, coloredRanges, menuMeta, nodeMenu, nodeMenuRef, placeFloatingPanel,
    setNodeMenuPosition, setTooltipPosition, tooltip, tooltipCladeName, tooltipMeta, tooltipRef,
    viewHeight, viewWidth
  });

  const { collapsedDescriptionGeometry, getContentBounds } = useContentBounds({
    cladeAnnotations, collapsedMarkerPoints, cx, cy, datasetTrackBaseRadius, datasetTrackSpan,
    datasets, isRectangular, isUnrooted, leafGap: rowGap, leafLabelTargets, links, nodeMeta, nodeSymbolStyle, nodes,
    radialLayoutScale, rectDatasetStartX, rectLeft, rectangularAncestorBranch,
    nodeBars, rotateBoardPoint, rowsBottom, rowsTop, settings, timeAxis, viewHeight, viewWidth
  });

  const { canvasPoint, fitViewport, getExportBounds, screenToWorld, shownViewport, zoomViewport } = useViewportFitting({
    autoFitKey, canvasRef, contentRotation, cx, cy, datasetTrackBaseRadius, datasetTrackSpan,
    focusedTipIdRef, getContentBounds, incomingLinkByChildId, isRectangular, isUnrooted, leafGap, leafLabelTargets,
    legends, nodes, onViewportChange, onViewportMove, radialLayoutScale, rectSlotCount, rectTop, rotateBoardPoint, scaleBarAtZoom, selectedTipId,
    setViewport, settings, showScale, viewHeight, viewKey, viewSizeMeasured, viewWidth, viewport
  });

  // The scale bar is drawn in screen space; its value can change with the zoom.
  const { length: scaleBarLength, value: scaleBarValue } = scaleBarAtZoom(shownViewport.scale);

  const { hitLeafLabelAt, hitLegendAt, hitNodeAt, hitScaleBarAt } = useHitTesting({
    collapsedMarkerPoints, isRectangular, leafLabelTargets, legends, nodes, scaleBarLength, settings,
    showScale, viewport
  });

  // A legend dragged past the edge is stored where it stops.
  function moveLegend(legendId, position) {
    const legend = legends.find((item) => item.id === legendId);
    if (!legend) return;
    const { x, y } = keepLegendInView({ ...legend, ...position }, { width: viewWidth, height: viewHeight });
    onLegendChange?.(legendId, { x, y });
  }

  const { onPointerDown, onPointerLeave, onPointerMove, onPointerUp, onWheel, updateHover } = usePointerInteraction({
    canvasPoint, hitLeafLabelAt, hitLegendAt, hitNodeAt, hitScaleBarAt, legendDragRef,
    // Called on a click, after the scene renderer below has run.
    datasetAt: (screenPoint) => sceneDatasetAt(screenPoint), onDatasetSelect,
    onLegendChange: moveLegend, onLegendOpen, onLegendSelect, panRef, pointerStartRef, scaleBarValue, screenToWorld,
    setActiveNodeSubmenu, setFocusedLegendId, setHoveredLeafId, setHoveredLegendId, setHoveredNodeId,
    setHoveredScaleBar, setNodeMenu, setScaleMenu, setTooltip, setViewport, viewport, zoomViewport
  });

  // React's onWheel listener is passive, so preventDefault() would be ignored (and logged);
  // bind the wheel handler natively instead, always calling the latest one.
  const wheelHandlerRef = useRef(onWheel);
  wheelHandlerRef.current = onWheel;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const handleWheel = (event) => wheelHandlerRef.current(event);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [canvasRef]);

  const {
    applyScaleBarDraft, chooseNodeMenuAction, copyNodeMenuText, onCanvasDragEnter, onCanvasDragLeave,
    onCanvasDragOver, onCanvasDrop, resetScaleBarValue, updateNodeSubmenu
  } = useCanvasMenus({
    dragDepthRef, menuMeta, onDatasetDrop, onError, onNodeMenuAction, onScaleBarValueChange,
    onStatus, scaleMenu, setActiveNodeSubmenu, setDatasetDragActive, setNodeMenu, setScaleMenu
  });

  const { datasetAt: sceneDatasetAt } = useSceneRenderer({
    branchLabelAnchor, branchLabelTextPlacement, branchStyleForLink, branchStyles, canvasRef,
    cladeAnnotations, cladeLabelBounds, collapsedDescriptionGeometry, collapsedMarkerPoints,
    coloredRanges, contentRotation, cx, cy, datasetTrackBaseRadius, datasets, fitViewport,
    getExportBounds, highlightedIds, highlightedLeafIds, hoveredNodeId, hoveredScaleBar, hoveredTriangleMeta, incomingBranchOneThirdPoint, isRectangular, isRooted,
    isUnrooted, labelRadius, labelStyleForNode, labelStyles, leafGap: rowGap, leafLabelGeometry,
    leafLabelTargets, leaves, legends, links, maxDistance, nodeLabelValue, nodeMeta, nodeStyles,
    nodeSymbolStyle, nodes, notes, onNodeMenuAction, outer, positions, radialDirection, radialInner,
    radialLayoutScale, radialOuter, rectAlignedLabelX, rectDatasetStartX, rectLabelX,
    rectLeft, rectPoint, rectWidth, rectangularAncestorBranch, refEl, rowsBottom, rowsTop, scaleBarLength,
    scaleBarValue, scaleMenu, searchLeafIds, selectedTipId, selectedTipIds, setViewport, settings,
    nodeBars, radialPointAtRadius, shouldDrawNodeLabel, showScale, timeAxis, transformAroundCenter, tree, unrootedScale, viewHeight,
    // Where the view is going when a fit is pending, so the new scene is painted there at once.
    viewSizeMeasured, viewWidth, viewport: shownViewport, visibleLabelEvery, zoom, zoomViewport
  });

  const canvasContext = {
    activeNodeSubmenu,
    applyScaleBarDraft,
    chooseNodeMenuAction,
    coloredRanges,
    copyNodeMenuText,
    focusedLegend,
    focusedLegendMetrics,
    labelStyleForNode,
    menuMeta,
    menuTitle,
    nodeMenu,
    nodeMenuPosition,
    nodeMenuRef,
    onLegendDelete,
    positions,
    resetScaleBarValue,
    scaleMenu,
    setActiveNodeSubmenu,
    setFocusedLegendId,
    setHoveredLegendId,
    setScaleMenu,
    timeTree,
    tooltip,
    tooltipCladeName,
    tooltipIsTip,
    tooltipMeta,
    tooltipPosition,
    tooltipRef,
    tooltipTitle,
    updateNodeSubmenu,
    viewHeight,
    viewWidth
  };

  return (
    <CanvasContext.Provider value={canvasContext}>
    <div
          ref={canvasWrapRef}
          className={`canvas-wrap ${isDatasetDragActive ? "dataset-drag-active" : ""}`}
          onDragEnter={onCanvasDragEnter}
          onDragOver={onCanvasDragOver}
          onDragLeave={onCanvasDragLeave}
          onDrop={onCanvasDrop}
        >
          <canvas
            ref={canvasRef}
            width={viewWidth}
            height={viewHeight}
            className="tree-canvas"
            data-paper-hidpi="on"
            aria-label={t("Phylogenetic tree visualization")}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerLeave}
            onMouseMove={updateHover}
            onMouseLeave={onPointerLeave}
            onDoubleClick={() => setViewport(fitViewport())}
            style={{ width: "100%", height: "100%", cursor: legendDragRef.current ? "grabbing" : hoveredLegendId ? "grab" : hoveredScaleBar || hoveredNodeId || hoveredLeafId ? "pointer" : "default" }}
          />
          {focusedLegend && focusedLegendMetrics && (
            <LegendSelectionFrame />
          )}
          {scaleMenu && (
            <ScaleBarMenu />
          )}
          <DropOverlay
            active={isDatasetDragActive}
            title={t("Drop dataset to apply")}
            hint={t("Leaf label style files and tree datasets are accepted here")}
          />
          {tooltipMeta && tooltip && (
            <NodeTooltip />
          )}
          {nodeMenu && menuMeta && (
            <NodeActionMenu />
          )}
        </div>
    </CanvasContext.Provider>
  );
}
