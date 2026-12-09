// Hover, wheel zoom, panning, clicking nodes and dataset tracks, and dragging legends.
export function usePointerInteraction({
  canvasPoint, datasetAt, hitLeafLabelAt, hitLegendAt, hitNodeAt, hitScaleBarAt, legendDragRef, onLegendChange,
  onDatasetSelect, onLegendOpen, onLegendSelect, panRef, pointerStartRef, scaleBarValue, screenToWorld, setActiveNodeSubmenu,
  setFocusedLegendId, setHoveredLeafId, setHoveredLegendId, setHoveredNodeId, setHoveredScaleBar,
  setNodeMenu, setScaleMenu, setTooltip, setViewport, viewport, zoomViewport
}) {
  function updateHover(event) {
    if (panRef.current) return;
    const screen = canvasPoint(event);
    const hitLegend = hitLegendAt(screen);
    if (hitLegend) {
      setHoveredLegendId(hitLegend.id);
      setHoveredScaleBar(false);
      setHoveredNodeId(null);
      setHoveredLeafId(null);
      setTooltip(null);
      return;
    }
    setHoveredLegendId(null);
    if (hitScaleBarAt(screen)) {
      setHoveredScaleBar(true);
      setHoveredNodeId(null);
      setHoveredLeafId(null);
      setTooltip(null);
      return;
    }
    setHoveredScaleBar(false);
    const [worldX, worldY] = screenToWorld(screen);
    const worldPoint = [worldX, worldY];
    let best = null;
    const hitNode = hitNodeAt(worldX, worldY);
    if (hitNode) best = { type: "node", node: hitNode, distance: 0 };
    const hitLeafLabel = hitLeafLabelAt(worldPoint);
    if (hitLeafLabel && (!best || best.distance > 0)) best = { type: "leaf", target: hitLeafLabel, distance: 0 };
    setHoveredNodeId(best?.type === "node" ? best.node.id : null);
    setHoveredLeafId(best?.type === "leaf" ? best.target.leaf.id : null);
    setTooltip(best ? { x: screen[0], y: screen[1] } : null);
  }

  function onWheel(event) {
    event.preventDefault();
    setNodeMenu(null);
    setScaleMenu(null);
    zoomViewport(event.deltaY < 0 ? 1.12 : 0.89, canvasPoint(event));
  }

  function onPointerDown(event) {
    const [x, y] = canvasPoint(event);
    const hitLegend = hitLegendAt([x, y]);
    if (hitLegend && event.button === 0) {
      legendDragRef.current = { pointerId: event.pointerId, screenX: x, screenY: y, x: hitLegend.x, y: hitLegend.y, id: hitLegend.id };
      onLegendSelect?.(hitLegend.id);
      setFocusedLegendId(hitLegend.id);
      setHoveredLegendId(hitLegend.id);
      panRef.current = null;
      pointerStartRef.current = null;
      setNodeMenu(null);
      setScaleMenu(null);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button === 0) setFocusedLegendId(null);
    if (hitScaleBarAt([x, y])) {
      setScaleMenu({
        x: x + 12,
        y: y + 12,
        draft: Number(scaleBarValue.toPrecision(6)).toString()
      });
      setHoveredScaleBar(true);
      setHoveredNodeId(null);
      setHoveredLeafId(null);
      setTooltip(null);
      setNodeMenu(null);
      panRef.current = null;
      pointerStartRef.current = null;
      return;
    }
    pointerStartRef.current = { x, y };
    panRef.current = { pointerId: event.pointerId, x, y, viewport };
    setHoveredNodeId(null);
    setHoveredLeafId(null);
    setHoveredScaleBar(false);
    setTooltip(null);
    setNodeMenu(null);
    setScaleMenu(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    const legendDrag = legendDragRef.current;
    if (legendDrag && legendDrag.pointerId === event.pointerId) {
      const screenPoint = canvasPoint(event);
      onLegendChange?.(legendDrag.id, {
        x: legendDrag.x + screenPoint[0] - legendDrag.screenX,
        y: legendDrag.y + screenPoint[1] - legendDrag.screenY
      });
      return;
    }
    const active = panRef.current;
    if (active && active.pointerId === event.pointerId) {
      const [x, y] = canvasPoint(event);
      setViewport({
        ...active.viewport,
        x: active.viewport.x + x - active.x,
        y: active.viewport.y + y - active.y
      });
      return;
    }
    updateHover(event);
  }

  function onPointerUp(event) {
    const legendDrag = legendDragRef.current;
    if (legendDrag?.pointerId === event.pointerId) {
      legendDragRef.current = null;
      // A click rather than a drag: show the legend's settings.
      const [x, y] = canvasPoint(event);
      if (Math.hypot(x - legendDrag.screenX, y - legendDrag.screenY) < 4) onLegendOpen?.(legendDrag.id);
      return;
    }
    if (panRef.current?.pointerId === event.pointerId) {
      const [x, y] = canvasPoint(event);
      const start = pointerStartRef.current;
      const moved = start ? Math.hypot(x - start.x, y - start.y) : 0;
      const [worldX, worldY] = screenToWorld([x, y]);
      const worldPoint = [worldX, worldY];
      const hitNode = moved < 4 ? hitNodeAt(worldX, worldY) : null;
      const hitLeafLabel = moved < 4 && !hitNode ? hitLeafLabelAt(worldPoint) : null;
      if (hitNode) {
        setNodeMenu({ nodeId: hitNode.id, source: "node", x, y });
        setScaleMenu(null);
        setActiveNodeSubmenu(null);
        setHoveredNodeId(hitNode.id);
        setTooltip(null);
      } else if (hitLeafLabel) {
        setNodeMenu({ nodeId: hitLeafLabel.leaf.id, source: "leaf-label", x, y });
        setScaleMenu(null);
        setActiveNodeSubmenu(null);
        setHoveredLeafId(hitLeafLabel.leaf.id);
        setTooltip(null);
      } else if (moved < 4 && onDatasetSelect) {
        // A strip, heatmap cell, bar, binary symbol or alignment: edit its dataset.
        const datasetId = datasetAt?.([x, y]);
        if (datasetId) onDatasetSelect(datasetId);
      }
      panRef.current = null;
      pointerStartRef.current = null;
    }
  }

  function onPointerLeave() {
    panRef.current = null;
    legendDragRef.current = null;
    setHoveredNodeId(null);
    setHoveredLeafId(null);
    setHoveredScaleBar(false);
    setHoveredLegendId(null);
    setTooltip(null);
  }

  return { onPointerDown, onPointerLeave, onPointerMove, onPointerUp, onWheel, updateHover };
}
