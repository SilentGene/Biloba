import { useEffect, useLayoutEffect } from "react";

// Follow the canvas size and keep the view steady when it changes.
export function useCanvasResize({
  canvasRef, previousViewSizeRef, resizeFrameRef, setViewSize, setViewport, viewHeight, viewSize,
  viewWidth
}) {
  // The first measurement is taken before the browser paints, so the first picture already has the
  // real size; later changes (window or panel resizes) are batched into the next frame.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const target = canvas?.parentElement;
    const measure = () => {
      const rect = target?.getBoundingClientRect();
      const width = Math.round(rect?.width || 0);
      const height = Math.round(rect?.height || 0);
      return width > 0 && height > 0 ? { width: Math.max(64, width), height: Math.max(64, height) } : null;
    };
    const applySize = (size) => setViewSize((current) => (
      current.measured && current.width === size.width && current.height === size.height
        ? current
        : { ...size, measured: true }
    ));
    const initial = measure();
    if (initial) previousViewSizeRef.current = { ...initial, measured: true };
    // Without a measurable parent, draw at the default size rather than not at all.
    setViewSize((current) => (initial ? { ...initial, measured: true } : { ...current, measured: true }));
    if (!target) return undefined;
    const syncSize = () => {
      const size = measure();
      if (!size) return;
      if (resizeFrameRef.current) cancelAnimationFrame(resizeFrameRef.current);
      resizeFrameRef.current = requestAnimationFrame(() => {
        resizeFrameRef.current = null;
        applySize(size);
      });
    };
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
