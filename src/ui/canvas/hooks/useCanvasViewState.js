import { useEffect, useMemo, useRef, useState } from "react";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../../../render/canvasSize.js";
import { keepLegendsInView, legendDimensions } from "../../../model/legends.js";

// Refs and view state of the canvas (viewport, hover, menus, legend focus) and floating panel placement.
export function useCanvasViewState({ legends: storedLegends }) {
  const canvasRef = useRef(null);

  const canvasWrapRef = useRef(null);

  const tooltipRef = useRef(null);

  const nodeMenuRef = useRef(null);

  const panRef = useRef(null);

  const focusedTipIdRef = useRef(null);

  const legendDragRef = useRef(null);

  const pointerStartRef = useRef(null);

  const resizeFrameRef = useRef(null);

  const previousViewSizeRef = useRef({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT });

  const dragDepthRef = useRef(0);

  const [viewport, setViewport] = useState({ scale: 1, x: 0, y: 0 });

  // `measured` turns true once the canvas's real size is known; nothing is drawn before that, so a
  // large window does not first show the tree fitted to the default size.
  const [viewSize, setViewSize] = useState({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, measured: false });

  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const [hoveredLeafId, setHoveredLeafId] = useState(null);

  const [tooltip, setTooltip] = useState(null);

  const [nodeMenu, setNodeMenu] = useState(null);

  const [tooltipPosition, setTooltipPosition] = useState(null);

  const [nodeMenuPosition, setNodeMenuPosition] = useState(null);

  const [scaleMenu, setScaleMenu] = useState(null);

  const [hoveredScaleBar, setHoveredScaleBar] = useState(false);

  const [hoveredLegendId, setHoveredLegendId] = useState(null);

  const [focusedLegendId, setFocusedLegendId] = useState(null);

  const [activeNodeSubmenu, setActiveNodeSubmenu] = useState(null);

  const [isDatasetDragActive, setDatasetDragActive] = useState(false);

  const viewWidth = viewSize.width;

  const viewHeight = viewSize.height;

  const viewSizeMeasured = viewSize.measured;

  // Where the legends are drawn, clicked and exported: part of each is always on the canvas. The stored
  // positions stay as they are, so a legend returns to its place when the window grows again.
  const legends = useMemo(
    () => (viewSizeMeasured ? keepLegendsInView(storedLegends, { width: viewWidth, height: viewHeight }) : storedLegends),
    [storedLegends, viewHeight, viewSizeMeasured, viewWidth]
  );

  const focusedLegend = legends.find((legend) => legend.id === focusedLegendId) || null;

  const focusedLegendMetrics = focusedLegend ? legendDimensions(focusedLegend) : null;

  useEffect(() => {
    function clearLegendFocus(event) {
      if (!canvasWrapRef.current?.contains(event.target)) setFocusedLegendId(null);
    }
    function clearLegendFocusOnWindowBlur() {
      setFocusedLegendId(null);
    }
    document.addEventListener("pointerdown", clearLegendFocus, true);
    window.addEventListener("blur", clearLegendFocusOnWindowBlur);
    return () => {
      document.removeEventListener("pointerdown", clearLegendFocus, true);
      window.removeEventListener("blur", clearLegendFocusOnWindowBlur);
    };
  }, []);

  function clampToRange(value, min, max) {
    if (max < min) return min;
    return Math.max(min, Math.min(max, value));
  }

  function placeFloatingPanel(anchor, panel, options = {}) {
    if (!anchor || !panel) return null;
    const {
      viewWidth: panelViewWidth,
      viewHeight: panelViewHeight,
      offsetX = 0,
      offsetY = 0,
      margin = 12,
      preferAbove = false,
      preferLeft = false
    } = options;
    if (!Number.isFinite(panelViewWidth) || !Number.isFinite(panelViewHeight) || panelViewWidth <= 0 || panelViewHeight <= 0) return null;
    const width = Math.min(panel.width, Math.max(panelViewWidth - margin * 2, 0));
    const height = Math.min(panel.height, Math.max(panelViewHeight - margin * 2, 0));
    const belowTop = anchor.y + offsetY;
    const aboveTop = anchor.y - offsetY - height;
    const rightLeft = anchor.x + offsetX;
    const leftLeft = anchor.x - offsetX - width;
    const fitsBelow = belowTop + height <= panelViewHeight - margin;
    const fitsAbove = aboveTop >= margin;
    const fitsRight = rightLeft + width <= panelViewWidth - margin;
    const fitsLeft = leftLeft >= margin;

    let top = belowTop;
    if (preferAbove ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove) top = aboveTop;

    let left = rightLeft;
    if (preferLeft ? fitsLeft || !fitsRight : !fitsRight && fitsLeft) left = leftLeft;

    return {
      left: clampToRange(left, margin, Math.max(margin, panelViewWidth - width - margin)),
      top: clampToRange(top, margin, Math.max(margin, panelViewHeight - height - margin))
    };
  }

  return {
    activeNodeSubmenu, canvasRef, canvasWrapRef, dragDepthRef, focusedLegend, focusedLegendMetrics,
    focusedTipIdRef, hoveredLeafId, hoveredLegendId, hoveredNodeId, hoveredScaleBar,
    isDatasetDragActive, legendDragRef, legends, nodeMenu, nodeMenuPosition, nodeMenuRef, panRef,
    placeFloatingPanel, pointerStartRef, previousViewSizeRef, resizeFrameRef, scaleMenu,
    setActiveNodeSubmenu, setDatasetDragActive, setFocusedLegendId, setHoveredLeafId,
    setHoveredLegendId, setHoveredNodeId, setHoveredScaleBar, setNodeMenu, setNodeMenuPosition,
    setScaleMenu, setTooltip, setTooltipPosition, setViewSize, setViewport, tooltip, tooltipPosition,
    tooltipRef, viewHeight, viewSizeMeasured, viewWidth, viewport
  };
}
