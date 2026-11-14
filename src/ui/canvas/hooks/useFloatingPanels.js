import { useLayoutEffect } from "react";

// Keep the tooltip and node menu inside the canvas.
export function useFloatingPanels({
  activeNodeSubmenu, coloredRanges, menuMeta, nodeMenu, nodeMenuRef, placeFloatingPanel,
  setNodeMenuPosition, setTooltipPosition, tooltip, tooltipCladeName, tooltipMeta, tooltipRef,
  viewHeight, viewWidth
}) {
  useLayoutEffect(() => {
    if (!tooltip) {
      setTooltipPosition(null);
      return;
    }
    const panel = tooltipRef.current?.getBoundingClientRect();
    if (!panel) return;
    setTooltipPosition((current) => {
      const next = placeFloatingPanel(
        { x: tooltip.x, y: tooltip.y },
        { width: panel.width, height: panel.height },
        { viewWidth, viewHeight, offsetX: 14, offsetY: 14, margin: 12 }
      );
      if (!next) return current;
      return current && current.left === next.left && current.top === next.top ? current : next;
    });
  }, [tooltip, tooltipMeta, tooltipCladeName, viewWidth, viewHeight]);

  useLayoutEffect(() => {
    if (!nodeMenu) {
      setNodeMenuPosition(null);
      return;
    }
    const panel = nodeMenuRef.current?.getBoundingClientRect();
    if (!panel) return;
    setNodeMenuPosition((current) => {
      const next = placeFloatingPanel(
        { x: nodeMenu.x, y: nodeMenu.y },
        { width: panel.width, height: panel.height },
        { viewWidth, viewHeight, offsetX: 10, offsetY: 10, margin: 12 }
      );
      if (!next) return current;
      return current && current.left === next.left && current.top === next.top ? current : next;
    });
  }, [nodeMenu, menuMeta, activeNodeSubmenu, coloredRanges.length, viewWidth, viewHeight]);
}
