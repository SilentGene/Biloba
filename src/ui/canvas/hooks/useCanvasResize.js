import { useLayoutEffect } from "react";

// Follow the canvas size. A resize keeps the zoom and what is in the middle of the canvas.
export function useCanvasResize({
  canvasRef, previousViewSizeRef, resizeFrameRef, setViewSize, setViewport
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
    // Size and position change in one render, so the tree is not painted at the old position first.
    const applySize = (size) => {
      const previous = previousViewSizeRef.current;
      if (previous.width === size.width && previous.height === size.height) return;
      previousViewSizeRef.current = size;
      setViewSize({ ...size, measured: true });
      setViewport((current) => ({
        ...current,
        x: current.x + (size.width - previous.width) / 2,
        y: current.y + (size.height - previous.height) / 2
      }));
    };
    const initial = measure();
    if (initial) previousViewSizeRef.current = initial;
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
}
