import { useEffect, useRef } from "react";
import { readPanelWidth, writePanelWidth } from "../state/preferences.js";

// Once a side panel is dragged, the canvas column keeps at least this much room (--canvas-min-width).
const canvasMinWidth = 420;
const keyStep = 16;

// The two side panels of the `.app` grid. `side` is the panel's side of the window: the handle
// is on its inner edge, so dragging towards the canvas widens it.
export const panelResizeConfigs = {
  sidebar: {
    side: "left", selector: ".sidebar", other: ".inspector", widthVar: "--sidebar-width",
    storageKey: "biloba.sidebarWidth", minWidth: 200, maxWidth: 520
  },
  inspector: {
    side: "right", selector: ".inspector", other: ".sidebar", widthVar: "--inspector-width",
    storageKey: "biloba.inspectorWidth", minWidth: 280, maxWidth: 760
  }
};

// The width a panel may take in an app of `appWidth` px whose other side panel is `otherWidth` px.
export function clampPanelWidth(config, width, appWidth, otherWidth) {
  const roomLeft = appWidth - otherWidth - canvasMinWidth;
  const max = Math.max(config.minWidth, Math.min(config.maxWidth, roomLeft));
  return Math.round(Math.min(max, Math.max(config.minWidth, width)));
}

const appOf = (element) => element?.closest(".app") || null;
const panelOf = (root, selector) => root?.querySelector(`:scope > ${selector}`) || null;

function clampFor(config, handle, width) {
  const root = appOf(handle);
  if (!root) return Math.round(width);
  const other = panelOf(root, config.other);
  return clampPanelWidth(config, width, root.clientWidth, other?.getBoundingClientRect().width || 0);
}

function applyWidth(config, handle, width) {
  const root = appOf(handle);
  if (!root) return;
  if (width === null) root.style.removeProperty(config.widthVar);
  else root.style.setProperty(config.widthVar, `${width}px`);
  // The canvas may get narrower than its usual minimum only while a panel has been dragged.
  const dragged = Object.values(panelResizeConfigs).some((item) => root.style.getPropertyValue(item.widthVar));
  if (dragged) root.style.setProperty("--canvas-min-width", `${canvasMinWidth}px`);
  else root.style.removeProperty("--canvas-min-width");
}

// Dragging a side panel's inner edge sets its width (a variable of the `.app` grid); double-click
// or Home goes back to the default width, the arrow keys step it. The width is remembered.
// `kind` is a key of `panelResizeConfigs`; put `handleRef` and `handleProps` on the handle.
export function usePanelResize(kind) {
  const config = panelResizeConfigs[kind];
  const handleRef = useRef(null);
  const dragRef = useRef(null);

  const clamp = (width) => clampFor(config, handleRef.current, width);
  const apply = (width) => applyWidth(config, handleRef.current, width);
  // Pointer movement that widens the panel: to the right for the left panel, and the reverse.
  const grow = (dx) => (config.side === "left" ? dx : -dx);

  function currentWidth() {
    return panelOf(appOf(handleRef.current), config.selector)?.getBoundingClientRect().width || config.minWidth;
  }

  function setWidth(width) {
    const next = width === null ? null : clamp(width);
    apply(next);
    writePanelWidth(config.storageKey, next);
  }

  useEffect(() => {
    // The saved width, kept inside the window when the window gets smaller.
    const applySaved = () => {
      const saved = readPanelWidth(config.storageKey);
      if (saved !== null) applyWidth(config, handleRef.current, clampFor(config, handleRef.current, saved));
    };
    applySaved();
    window.addEventListener("resize", applySaved);
    return () => window.removeEventListener("resize", applySaved);
  }, [config]);

  const endDrag = () => {
    dragRef.current = null;
    document.body.classList.remove("is-resizing-panel");
  };

  const handleProps = {
    onPointerDown(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      dragRef.current = { startX: event.clientX, startWidth: currentWidth() };
      document.body.classList.add("is-resizing-panel");
    },
    onPointerMove(event) {
      const drag = dragRef.current;
      if (!drag) return;
      apply(clamp(drag.startWidth + grow(event.clientX - drag.startX)));
    },
    onPointerUp(event) {
      const drag = dragRef.current;
      if (!drag) return;
      endDrag();
      event.currentTarget.releasePointerCapture?.(event.pointerId);
      setWidth(drag.startWidth + grow(event.clientX - drag.startX));
    },
    onPointerCancel: endDrag,
    onDoubleClick() {
      setWidth(null);
    },
    onKeyDown(event) {
      if (event.key === "ArrowLeft") setWidth(currentWidth() + grow(-keyStep));
      else if (event.key === "ArrowRight") setWidth(currentWidth() + grow(keyStep));
      else if (event.key === "Home") setWidth(null);
      else return;
      event.preventDefault();
    }
  };

  return { handleProps, handleRef };
}
