import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { arrayMax } from "../../../utils/numbers.js";
import * as scope from "../../../render/canvas/shapes.js";
import { sceneSvg } from "../../../render/canvas/svg.js";
import { createBarDrawing } from "../../../render/scene/bars.js";
import { createBarLabelDrawing } from "../../../render/scene/barLabels.js";
import { createBinaryDrawing } from "../../../render/scene/binary.js";
import { createGeneOrderDrawing } from "../../../render/scene/geneOrder.js";
import { createCollapsedMarkerDrawing } from "../../../render/scene/collapsedMarkers.js";
import { createColoredRangeDrawing } from "../../../render/scene/coloredRanges.js";
import { createColoredStripDrawing } from "../../../render/scene/coloredStrips.js";
import { createColoredStripShapes } from "../../../render/scene/coloredStripShapes.js";
import { createDatasetRowLookup } from "../../../render/scene/datasetRows.js";
import { createDrawingPrimitives } from "../../../render/scene/primitives.js";
import { createHeatmapCellDrawing } from "../../../render/scene/heatmapCells.js";
import { createHeatmapDrawing } from "../../../render/scene/heatmap.js";
import { createHeatmapLabelDrawing } from "../../../render/scene/heatmapLabels.js";
import { createLegendDrawing } from "../../../render/scene/legends.js";
import { createMsaDrawing } from "../../../render/scene/msa.js";
import { createLinkHelpers } from "../../../render/scene/linkHelpers.js";
import { createRadialBarDrawing } from "../../../render/scene/radialBars.js";
import { createRadialTrackGeometry } from "../../../render/scene/radialTracks.js";
import { createTrackDrawing } from "../../../render/scene/tracks.js";
import { createDatasetHitIndex } from "../../../render/scene/datasetHits.js";
import { createBranchAndNodeDrawing } from "../../../render/scene/drawBranchesAndNodes.js";
import { drawCladeHighlight, drawColoredRanges } from "../../../render/scene/cladeHighlightAndRanges.js";
import { createLeafLabelDrawing, drawTreeLabels } from "../../../render/scene/drawTreeLabels.js";
import { createHoverLayer, createSceneRecorder } from "../../../render/scene/hoverLayer.js";
import { drawScaleBar } from "../../../render/scene/scaleBar.js";
import { drawNotes } from "../../../render/scene/notes.js";
import { createScenePainter } from "../../../render/scene/painter.js";
import { createNodeBarDrawing } from "../../../render/scene/nodeBars.js";
import { createTimeAxisDrawing } from "../../../render/scene/timeAxis.js";
import { createLabelOffsetter } from "../../../render/scene/labelOffset.js";

// Highlighting a clade of more nodes than this takes a noticeable moment, so it waits until the
// pointer rests on the node (ms) instead of running for every node the pointer passes.
const largeClade = 4000;
const largeCladeDelay = 80;
const noHover = { highlightedIds: null, highlightedLeafIds: new Set(), hoveredNodeId: null, hoveredTriangleMeta: null };
const noSearch = new Set();
const extraLabelGroupSize = 32;

// Draws the tree scene. The scene is rebuilt only when what it shows changes; panning
// and zooming only move it, and hovering swaps a few items in place (see render/scene/hoverLayer.js).
// Leaves matching the leaf search (`searchLeafIds`) are highlighted the same way, in a layer below
// the hover highlight.
export function useSceneRenderer({
  branchLabelAnchor, branchLabelTextPlacement, branchStyleForLink, branchStyles, canvasRef,
  cladeAnnotations, cladeLabelBounds, collapsedDescriptionGeometry, collapsedMarkerPoints,
  coloredRanges, contentRotation, cx, cy, datasetTrackBaseRadius, datasets, fitViewport,
  getExportBounds, highlightedIds, highlightedLeafIds, hoveredNodeId, hoveredScaleBar,
  hoveredTriangleMeta, incomingBranchOneThirdPoint, isRectangular, isRooted, isUnrooted, labelRadius,
  labelStyleForNode, labelStyles, leafGap, leafLabelGeometry, leafLabelTargets, leaves, legends,
  links, maxDistance, nodeBars = null, nodeLabelValue, nodeMeta, nodeStyles, nodeSymbolStyle, nodes, notes = "", onNodeMenuAction,
  outer, positions, radialDirection, radialInner, radialLayoutScale, radialOuter, rectAlignedLabelX,
  rectDatasetStartX, rectLabelX, rectLeft, rectPoint, rectWidth, rowsBottom, rowsTop,
  radialPointAtRadius, rectangularAncestorBranch, refEl, scaleBarLength, scaleBarValue, scaleMenu, searchLeafIds = noSearch,
  selectedTipId, selectedTipIds, setViewport, settings, shouldDrawNodeLabel, showScale, timeAxis = null, transformAroundCenter, tree,
  unrootedScale, viewHeight, viewSizeMeasured = true, viewWidth, viewport, visibleLabelEvery, zoom, zoomViewport
}) {
  const sceneRef = useRef(null);

  // What the view and hover passes need, always from the latest render.
  const latestRef = useRef(null);
  useLayoutEffect(() => {
    latestRef.current = {
      cladeLabelBounds, fitViewport, getExportBounds, highlightedIds, highlightedLeafIds,
      hoveredNodeId, hoveredScaleBar, hoveredTriangleMeta, onNodeMenuAction, scaleBarLength,
      scaleBarValue, scaleMenu, searchLeafIds, setViewport, showScale, viewport, zoomViewport
    };
  });

  useEffect(() => {
    const { coloredStripEntries, heatmapRowForLeaf, leafHeatmapRowMap } = createDatasetRowLookup({ tree });

    const { isHighlighted, isSelectedTipLink, treeLeftEdge } = createLinkHelpers({ links, nodes, rectLeft, selectedTipId });

    if (!canvasRef.current || !viewSizeMeasured) return;

    if (!Number.isFinite(viewWidth) || !Number.isFinite(viewHeight) || viewWidth <= 0 || viewHeight <= 0) return;

    const canvas = canvasRef.current;

    const pixelRatio = window.devicePixelRatio || 1;

    // Also clears it.
    canvas.width = viewWidth * pixelRatio;

    canvas.height = viewHeight * pixelRatio;

    // While the window is being resized, the drawing keeps its size until it is drawn again.
    canvas.style.width = `${viewWidth}px`;

    canvas.style.height = `${viewHeight}px`;

    const background = new scope.Path.Rectangle({
      point: [0, 0],
      size: [viewWidth, viewHeight],
      fillColor: settings.background
    });

    const contentGroup = new scope.Group();

    const viewportGroup = new scope.Group([contentGroup]);

    const legendGroup = new scope.Group();

    // Everything on the canvas, from back to front.
    const layer = new scope.Group([background, viewportGroup, legendGroup]);

    const {
      addContent, collectContent, createLine, createText, drawLine, drawText, leafTextOptions,
      measuredLeafTextBounds
    } = createDrawingPrimitives({
      contentGroup, labelStyleForNode, leafLabelGeometry, scope, selectedTipIds, settings
    });

    const recorder = createSceneRecorder(contentGroup);

    const {
      drawRadialAnnularSector, drawRadialProjectedCell, drawRadialRing, radialAnglesForTargets,
      radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset, unscaledRadiusFromPoint
    } = createRadialTrackGeometry({
      addContent, cx, cy, datasetTrackBaseRadius, leaves, positions, radialLayoutScale, scope,
      settings, transformAroundCenter
    });

    const offsetLabelPoint = createLabelOffsetter({ cx, cy, radial: !isRectangular && !isUnrooted, settings });

    const {
      drawColoredRangeLabel, drawRadialColoredRangeLabel, drawRadialRangeSector,
      drawUnrootedCladeRange
    } = createColoredRangeDrawing({ addContent, createText, cx, cy, drawText, isRectangular, links, offsetLabelPoint, radialTrackPoint, scope });

    const collapsedTexts = [];

    const { drawCollapsedMarker, drawCollapsedTriangle } = createCollapsedMarkerDrawing({
      addContent, cladeAnnotations, collapsedDescriptionGeometry, collapsedMarkerPoints, drawText,
      scope, settings, texts: collapsedTexts
    });

    const { drawRadialHeatmapCell, drawRectangularHeatmapCell } = createHeatmapCellDrawing({
      addContent, drawRadialProjectedCell, drawText, leafGap, radialLeafAngularGap, scope, settings
    });

    const { drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, radialHeatmapBoundaryAngle } = createHeatmapLabelDrawing({
      addContent, createText, drawText, leaves, offsetLabelPoint, positions, radialLayoutScale,
      radialLeafAngularGap, radialTrackPoint, scope, settings
    });

    // Where a tip's attached dataset starts: right behind that tip's own label, measured from the
    // drawn text so that the same left margin leaves the same gap for every tip.
    const attachGap = 4;
    const rectLeafStartX = (leaf) => {
      if (!settings.showLabels) return leafLabelGeometry(leaf).guideFrom[0] + attachGap;
      const bounds = measuredLeafTextBounds(leaf);
      return bounds.right + bounds.backgroundPadding + attachGap;
    };

    // The same in a circular layout, as a radius.
    const radialLeafStartRadius = (leaf) => {
      if (!settings.showLabels) {
        const [x, y] = leafLabelGeometry(leaf).guideFrom;
        return (Math.hypot(x - cx, y - cy) + attachGap) / radialLayoutScale;
      }
      const bounds = measuredLeafTextBounds(leaf);
      const corners = [
        [bounds.left, bounds.top], [bounds.right, bounds.top],
        [bounds.left, bounds.bottom], [bounds.right, bounds.bottom]
      ];
      return (arrayMax(corners.map(([x, y]) => Math.hypot(x - cx, y - cy))) + bounds.backgroundPadding + attachGap) / radialLayoutScale;
    };

    const { drawHeatmapBackground, drawHeatmapDataset } = createHeatmapDrawing({
      addContent, drawAlignedHeatmapColumnName, drawRadialAnnularSector, drawRadialHeatmapCell,
      drawRadialHeatmapColumnName, drawRectangularHeatmapCell, heatmapRowForLeaf, isRectangular,
      isUnrooted, leafGap, leafHeatmapRowMap, leaves, positions, radialDirection,
      radialHeatmapBoundaryAngle, radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset,
      radialLeafStartRadius, rectDatasetStartX, rectLeafStartX, rectPoint, rowsBottom, rowsTop, scope, settings
    });

    const { drawBarColumnLabel, drawBarValueLabel, drawTrackTitle } = createBarLabelDrawing({
      drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, drawText, isRectangular, leafGap,
      offsetLabelPoint, radialHeatmapBoundaryAngle, radialTrackPoint, radialTrackRadiusAtOffset, rectDatasetStartX,
      rowsTop, settings
    });

    const {
      drawColoredStripLabel, drawRadialColoredStripSector, drawRadialStrokeArc,
      drawRectangularColoredStripShape
    } = createColoredStripShapes({ addContent, drawLine, drawText, isRectangular, offsetLabelPoint, radialTrackPoint, scope, settings });

    const { drawColoredStripDataset } = createColoredStripDrawing({
      addContent, coloredStripEntries, cx, cy, drawColoredStripLabel, drawRadialColoredStripSector, drawTrackTitle,
      drawRadialStrokeArc, drawRectangularColoredStripShape, isRectangular, isUnrooted, leafGap,
      leaves, measuredLeafTextBounds, positions, radialLayoutScale, radialLeafAngularGap,
      radialTrackPoint, radialTrackRadiusAtOffset, rectDatasetStartX, rectPoint, scope, settings
    });

    const { drawBinaryDataset } = createBinaryDrawing({
      addContent, drawBarColumnLabel, heatmapRowForLeaf, isRectangular, isUnrooted, leafGap,
      leafHeatmapRowMap, leaves, positions, radialTrackPoint, radialTrackRadiusAtOffset,
      radialLeafStartRadius, rectDatasetStartX, rectLeafStartX, rectPoint, scope
    });

    const { drawRadialBarSegment, drawRectangularBarDataset } = createBarDrawing({
      addContent, drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawLine,
      drawRadialAnnularSector, drawText, heatmapRowForLeaf, leafGap, leafHeatmapRowMap, leaves, positions,
      rectDatasetStartX, rectPoint, rowsBottom, rowsTop, scope, settings
    });

    const { drawBarDataset } = createRadialBarDrawing({
      drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawLine, drawRadialBarSegment,
      drawRadialStrokeArc, drawRectangularBarDataset, drawText, heatmapRowForLeaf,
      isRectangular, isUnrooted, leafHeatmapRowMap, leaves, positions, radialHeatmapBoundaryAngle,
      radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset, settings
    });

    const { drawGeneOrderDataset } = createGeneOrderDrawing({
      addContent, drawLine, drawText, heatmapRowForLeaf, isRectangular, leafGap, leafHeatmapRowMap, leaves,
      positions, rectDatasetStartX, rectPoint, rowsBottom, scope, settings
    });

    const { drawMsaDataset } = createMsaDrawing({
      addContent, isRectangular, leafGap, leaves, positions, rectDatasetStartX, rectPoint, scope, settings
    });

    const datasetHits = createDatasetHitIndex(contentGroup);

    const { drawDatasetTracks, drawNodeHalo } = createTrackDrawing({
      addContent, datasets, drawBarDataset, drawBinaryDataset, drawColoredStripDataset,
      drawGeneOrderDataset, drawHeatmapDataset, drawLine, drawMsaDataset, drawRadialRing, isRectangular, isUnrooted, leafGap,
      markDataset: datasetHits.mark, outer, rectDatasetStartX, rowsBottom, rowsTop, scope, settings
    });

    const { drawBranchesAndNodes, drawLink, drawNodeSymbol } = createBranchAndNodeDrawing({
      addContent, branchStyleForLink, drawCollapsedMarker, drawLine, isSelectedTipLink, links,
      nodeMeta, nodeSymbolStyle, nodes, rectangularAncestorBranch, scope, selectedTipIds, settings
    });

    const { drawLeafGuide, drawLeafText } = createLeafLabelDrawing({
      drawLine, drawText, leafTextOptions, selectedTipIds, settings
    });

    const { drawNodeBars } = createNodeBarDrawing({ addContent, scope, settings });

    const { drawTimeAxis, drawTimeGrid, drawTimescaleBands } = createTimeAxisDrawing({
      addContent, drawLine, drawText, markDataset: datasetHits.mark, pointAt: radialPointAtRadius, scope, settings
    });

    const { drawLegends } = createLegendDrawing({ createLine, createText, legendGroup, legends, scope });

    // The time grid and timescales placed behind the tree go behind everything.
    drawTimescaleBands(timeAxis, true);
    drawTimeGrid(timeAxis);

    // Ranges go behind the dataset tracks, so a range never hides a heatmap or strip.
    recorder.anchor("ranges");

    drawColoredRanges({
      addContent, coloredRanges, datasetTrackBaseRadius, drawColoredRangeLabel, drawRadialColoredRangeLabel,
      drawRadialRangeSector, drawUnrootedCladeRange, incomingBranchOneThirdPoint, isRectangular,
      isUnrooted, labelRadius, leafLabelTargets, nodeMeta, nodes, radialAnglesForTargets,
      radialInner, scope, settings, treeLeftEdge, unscaledRadiusFromPoint
    });

    drawDatasetTracks();

    // Under the branches, so a branch stays visible through its node's bar.
    drawNodeBars(nodeBars);

    drawBranchesAndNodes(recorder);

    drawTreeLabels({
      addContent, branchLabelAnchor, branchLabelTextPlacement, drawLeafGuide, drawLeafText,
      drawText, labelStyleForNode, leafLabelTargets, mark: recorder.mark, nodeLabelValue, nodeMeta,
      nodes, scope, settings, shouldDrawNodeLabel
    });

    recorder.anchor("leafLabelsEnd");

    drawTimescaleBands(timeAxis, false);
    drawTimeAxis(timeAxis);

    drawLegends();

    // Over the tree like the legends, in the canvas's bottom-left corner.
    const notesItem = settings.showNotes ? drawNotes({ createText, notes, viewHeight }) : null;

    if (notesItem) layer.addChild(notesItem);

    if (contentRotation) contentGroup.matrix = scope.Matrix.rotation(contentRotation, [cx, cy]);

    const searchLayer = createHoverLayer({ collectContent, contentGroup, recorder });
    const hoverLayer = createHoverLayer({ base: searchLayer, collectContent, contentGroup, recorder });
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const leafLabelTargetById = new Map(leafLabelTargets.map((target) => [target.leaf.id, target]));
    let scaleBarItems = [];
    let appliedView = null;
    let appliedHover = noHover;
    let appliedSearch = noSearch;

    // Pan, zoom and the scale bar (drawn in screen space, so its stroke follows the zoom).
    function applyView(state) {
      const highlighted = Boolean(state.hoveredScaleBar || state.scaleMenu);
      const { scaleBarLength: length, scaleBarValue: value, showScale: visible, viewport: view } = state;
      const key = [view.x, view.y, view.scale, visible, highlighted, length, value].join(",");
      if (key === appliedView) return false;
      appliedView = key;
      viewportGroup.matrix = new scope.Matrix(view.scale, 0, 0, view.scale, view.x, view.y);
      scaleBarItems.forEach((item) => item.remove());
      scaleBarItems = visible
        ? drawScaleBar({ branchWidth: settings.branchWidth, createLine, createText, highlighted, length, scale: view.scale, value })
        : [];
      scaleBarItems.forEach((item) => layer.addChild(item));
      return true;
    }

    const isHovering = (state) => Boolean(
      state.highlightedIds || state.highlightedLeafIds.size || state.hoveredNodeId || state.hoveredTriangleMeta
    );

    // Highlight the hovered clade, node, collapsed triangle or leaf label, in drawing order.
    function applyHover(state) {
      const previous = appliedHover;
      if (previous.highlightedIds === state.highlightedIds
        && previous.highlightedLeafIds === state.highlightedLeafIds
        && previous.hoveredNodeId === state.hoveredNodeId
        && previous.hoveredTriangleMeta === state.hoveredTriangleMeta) return false;
      appliedHover = state;
      if (!isHovering(previous) && !isHovering(state)) return false;
      hoverLayer.clear();
      const { highlightedIds, highlightedLeafIds, hoveredNodeId } = state;
      const triangleId = state.hoveredTriangleMeta?.node.id;
      const labelBounds = highlightedIds ? state.cladeLabelBounds() : null;
      if (labelBounds) {
        hoverLayer.insertAt("ranges", () => drawCladeHighlight({
          addContent, drawRadialRangeSector, highlightedIds, hoveredNodeId,
          incomingBranchOneThirdPoint, isRectangular, isUnrooted, labelBounds, labelRadius,
          leafLabelTargets, nodes, radialAnglesForTargets, scope, unscaledRadiusFromPoint
        }));
      }
      if (highlightedIds) {
        links.forEach((link, index) => {
          if (isHighlighted(link, highlightedIds) && !isSelectedTipLink(link)) {
            hoverLayer.replace(`link:${index}`, () => drawLink(link, true));
          }
        });
      }
      nodes.forEach((node) => {
        if (highlightedIds?.has(node.id) && !selectedTipIds.has(node.id)) {
          hoverLayer.replace(`symbol:${node.id}`, () => drawNodeSymbol(node, true));
        }
        if (node.id === triangleId) {
          hoverLayer.replace(`marker:${node.id}`, () => drawCollapsedTriangle(node, true));
        }
      });
      const hoveredNode = hoveredNodeId ? nodeById.get(hoveredNodeId) : null;
      if (hoveredNode && !nodeMeta.get(hoveredNode.id)?.node.collapsed) {
        hoverLayer.insertAt(`node:${hoveredNode.id}`, () => drawNodeHalo(hoveredNode));
      }
      if (highlightedLeafIds.size && settings.showLabels) {
        leafLabelTargets.forEach((target) => {
          if (!highlightedLeafIds.has(target.leaf.id)) return;
          if (settings.alignTips) hoverLayer.replace(`guide:${target.leaf.id}`, () => drawLeafGuide(target, true));
          hoverLayer.replace(`text:${target.leaf.id}`, () => drawLeafText(target, true, appliedSearch.has(target.leaf.id)));
        });
      }
      hoverLayer.commit();
      return true;
    }

    // Highlight the leaves matching the leaf search. Labels left out by tip label sampling are
    // drawn too, after all other leaf labels. The hover highlight sits on top, so it is cleared
    // first and applied again.
    function applySearch(state) {
      const matches = state.searchLeafIds || noSearch;
      if (matches === appliedSearch) return false;
      const hadMatches = appliedSearch.size > 0;
      const hover = appliedHover;
      applyHover(noHover);
      appliedSearch = matches;
      if (hadMatches) searchLayer.clear();
      if (matches.size && settings.showLabels) {
        const extra = [];
        leaves.forEach((leaf) => {
          if (!matches.has(leaf.id) || leaf.collapsed) return;
          const target = leafLabelTargetById.get(leaf.id);
          if (target) searchLayer.replace(`text:${leaf.id}`, () => drawLeafText(target, false, true));
          else extra.push(leafLabelGeometry(leaf));
        });
        // Grouped by runs of neighbouring leaves: inserting one item at a time into the large
        // content group is slow, while small groups can still be skipped when off screen.
        const groups = [];
        for (let start = 0; start < extra.length; start += extraLabelGroupSize) {
          const children = collectContent(() => extra.slice(start, start + extraLabelGroupSize).forEach((target) => {
            if (settings.alignTips) drawLeafGuide(target);
            drawLeafText(target, false, true);
          }));
          groups.push(new scope.Group(children));
        }
        if (groups.length) searchLayer.insertAt("leafLabelsEnd", () => groups.forEach(addContent));
        searchLayer.commit();
      }
      applyHover(hover);
      return true;
    }

    const takeChangedRegions = () => [...searchLayer.takeChangedRegions(), ...hoverLayer.takeChangedRegions()];

    // The export area also takes in the notes, drawn at the canvas's bottom-left corner.
    function withNotesBounds(bounds) {
      if (!notesItem) return bounds;
      const margin = 32;
      const notesBounds = notesItem.bounds;
      const minX = Math.min(bounds.minX, notesBounds.left - margin);
      const minY = Math.min(bounds.minY, notesBounds.top - margin);
      const maxX = Math.max(bounds.minX + bounds.width, notesBounds.right + margin);
      const maxY = Math.max(bounds.minY + bounds.height, notesBounds.bottom + margin);
      return { minX, minY, width: maxX - minX, height: maxY - minY };
    }

    // Exports never include the hover or search highlight.
    function exportFullSvg() {
      const latest = latestRef.current;
      const bounds = withNotesBounds(latest.getExportBounds());
      const search = appliedSearch;
      const hover = appliedHover;
      applySearch({ searchLeafIds: noSearch });
      applyHover(noHover);
      const svg = sceneSvg(layer, bounds, settings.background || "#ffffff");
      applySearch({ searchLeafIds: search });
      applyHover(hover);
      // The highlights are back as they were, so the canvas needs no repaint.
      takeChangedRegions();
      return svg;
    }

    applyView(latestRef.current);
    applySearch(latestRef.current);
    applyHover(latestRef.current);
    takeChangedRegions();

    const painter = createScenePainter({
      background, branchLabels: recorder.pieces.get("branchLabels")?.items, canvas, contentGroup, height: viewHeight, layer, pixelRatio, viewportGroup, width: viewWidth
    });
    painter.paintNow(latestRef.current.viewport);

    // A right-click on the text beside a collapsed clade opens the dialog for its triangle and text.
    function onMouseDown(event) {
      if (event.button !== 2) return;
      const box = canvas.getBoundingClientRect();
      const point = contentGroup.globalToLocal([event.clientX - box.left, event.clientY - box.top]);
      const hit = collapsedTexts.findLast(({ text }) => text.contains(point));
      if (!hit) return;
      event.preventDefault();
      latestRef.current.onNodeMenuAction?.("clade-text", nodeMeta.get(hit.nodeId)?.node);
    }
    canvas.addEventListener("mousedown", onMouseDown);

    sceneRef.current = {
      viewChanged(state) {
        if (applyView(state)) painter.viewChanged(state.viewport);
      },
      hoverChanged(state) {
        if (applyHover(state)) painter.regionsChanged(takeChangedRegions());
      },
      searchChanged(state) {
        if (applySearch(state)) painter.regionsChanged(takeChangedRegions());
      },
      datasetAt(screenPoint) {
        const scale = latestRef.current.viewport?.scale || 1;
        return datasetHits.datasetAt(screenPoint, 3 / scale);
      }
    };

    if (refEl) {
      refEl.current = {
        exportSvg: exportFullSvg,
        fit: () => latestRef.current.setViewport(latestRef.current.fitViewport()),
        zoomBy: (multiplier) => latestRef.current.zoomViewport(multiplier)
      };
    }

    return () => {
      if (refEl?.current?.exportSvg) refEl.current = null;
      sceneRef.current = null;
      canvas.removeEventListener("mousedown", onMouseDown);
      painter.dispose();
    };
  }, [links, nodes, leaves, positions, datasets, settings, coloredRanges, branchStyles, labelStyles, nodeStyles, cladeAnnotations, legends, notes, selectedTipId, isRectangular, isUnrooted, isRooted, outer, rowsBottom, rowsTop, rectDatasetStartX, rectLabelX, rectAlignedLabelX, labelRadius, visibleLabelEvery, zoom, selectedTipIds, viewWidth, viewHeight, viewSizeMeasured, rectWidth, radialOuter, maxDistance, nodeMeta, unrootedScale, contentRotation, tree, showScale, datasetTrackBaseRadius, leafGap, radialDirection, radialLayoutScale, rectLeft, timeAxis, nodeBars]);

  useEffect(() => {
    sceneRef.current?.viewChanged(latestRef.current);
  }, [viewport, hoveredScaleBar, scaleMenu, scaleBarLength, scaleBarValue, showScale]);

  useEffect(() => {
    const apply = () => sceneRef.current?.hoverChanged(latestRef.current);
    if (!(highlightedIds?.size > largeClade)) {
      apply();
      return undefined;
    }
    const timer = setTimeout(apply, largeCladeDelay);
    return () => clearTimeout(timer);
  }, [highlightedIds, highlightedLeafIds, hoveredNodeId, hoveredTriangleMeta]);

  useEffect(() => {
    sceneRef.current?.searchChanged(latestRef.current);
  }, [searchLeafIds]);

  // The dataset track drawn at a canvas point (for a click), or null.
  const datasetAt = useCallback((screenPoint) => sceneRef.current?.datasetAt(screenPoint) ?? null, []);

  return { datasetAt };
}
