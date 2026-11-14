import { useEffect } from "react";

// Follow the canvas size and keep the view steady when it changes.
export function useCanvasResize({
  canvasRef, previousViewSizeRef, resizeFrameRef, setViewSize, setViewport, viewHeight, viewSize,
  viewWidth
}) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const target = canvas?.parentElement;
    if (!target) return undefined;
    const syncSize = () => {
      const rect = target.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      if (width <= 0 || height <= 0) return;
      if (resizeFrameRef.current) cancelAnimationFrame(resizeFrameRef.current);
      resizeFrameRef.current = requestAnimationFrame(() => {
        resizeFrameRef.current = null;
        setViewSize((current) => {
          const next = {
            width: Math.max(64, width),
            height: Math.max(64, height)
          };
          return current.width === next.width && current.height === next.height ? current : next;
        });
      });
    };
    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(target);
    window.addEventListener("resize", syncSize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncSize);
      if (resizeFrameRef.current) cancelAnimationFrame(resizeFrameRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside TreeCanvas
  }, []);

  useEffect(() => {
    const previous = previousViewSizeRef.current;
    previousViewSizeRef.current = viewSize;
    if (previous.width === viewWidth && previous.height === viewHeight) return;
    setViewport((current) => ({
      ...current,
      x: current.x + (viewWidth - previous.width) / 2,
      y: current.y + (viewHeight - previous.height) / 2
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside TreeCanvas
  }, [viewHeight, viewSize, viewWidth]);
}
