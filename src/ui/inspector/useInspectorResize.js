import { useEffect, useRef } from "react";
import { readInspectorWidth, writeInspectorWidth } from "../../state/preferences.js";

export const inspectorMinWidth = 280;
const inspectorMaxWidth = 760;
// Once the panel is dragged, the canvas column keeps at least this much room (--canvas-min-width).
const canvasMinWidth = 420;
const keyStep = 16;

// The width the panel may take in an app of `appWidth` px whose left sidebar is `sidebarWidth` px.
export function clampInspectorWidth(width, appWidth, sidebarWidth) {
  const roomLeft = appWidth - sidebarWidth - canvasMinWidth;
  const max = Math.max(inspectorMinWidth, Math.min(inspectorMaxWidth, roomLeft));
  return Math.round(Math.min(max, Math.max(inspectorMinWidth, width)));
}

function clampFor(panel, width) {
  const root = panel?.closest(".app");
  if (!root) return Math.round(width);
  const sidebar = root.querySelector(":scope > .sidebar");
  return clampInspectorWidth(width, root.clientWidth, sidebar?.getBoundingClientRect().width || 0);
}

function applyWidth(panel, width) {
  const root = panel?.closest(".app");
  if (!root) return;
  if (width === null) {
    root.style.removeProperty("--inspector-width");
    root.style.removeProperty("--canvas-min-width");
  } else {
    root.style.setProperty("--inspector-width", `${width}px`);
    root.style.setProperty("--canvas-min-width", `${canvasMinWidth}px`);
  }
}

// Dragging the left edge of the right-hand panel sets its width (the `--inspector-width` of the
// `.app` grid); double-click or Home goes back to the default width. The width is remembered.
export function useInspectorResize() {
  const panelRef = useRef(null);
  const dragRef = useRef(null);

  const clamp = (width) => clampFor(panelRef.current, width);
  const apply = (width) => applyWidth(panelRef.current, width);

  function currentWidth() {
    return panelRef.current?.getBoundingClientRect().width || inspectorMinWidth;
  }

  function setWidth(width) {
    const next = width === null ? null : clamp(width);
    apply(next);
    writeInspectorWidth(next);
  }

  useEffect(() => {
    // The saved width, kept inside the window when the window gets smaller.
    const applySaved = () => {
      const saved = readInspectorWidth();
      if (saved !== null) applyWidth(panelRef.current, clampFor(panelRef.current, saved));
    };
    applySaved();
    window.addEventListener("resize", applySaved);
    return () => window.removeEventListener("resize", applySaved);
  }, []);

  const handleProps = {
    onPointerDown(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      dragRef.current = { startX: event.clientX, startWidth: currentWidth() };
      document.body.classList.add("is-resizing-inspector");
    },
    onPointerMove(event) {
      const drag = dragRef.current;
      if (!drag) return;
      apply(clamp(drag.startWidth + drag.startX - event.clientX));
    },
    onPointerUp(event) {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      document.body.classList.remove("is-resizing-inspector");
      event.currentTarget.releasePointerCapture?.(event.pointerId);
      setWidth(drag.startWidth + drag.startX - event.clientX);
    },
    onPointerCancel() {
      dragRef.current = null;
      document.body.classList.remove("is-resizing-inspector");
    },
    onDoubleClick() {
      setWidth(null);
    },
    onKeyDown(event) {
      if (event.key === "ArrowLeft") setWidth(currentWidth() + keyStep);
      else if (event.key === "ArrowRight") setWidth(currentWidth() - keyStep);
      else if (event.key === "Home") setWidth(null);
      else return;
      event.preventDefault();
    }
  };

  return { handleProps, panelRef };
}
