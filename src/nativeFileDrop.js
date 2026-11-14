import { getCurrentWebview } from "@tauri-apps/api/webview";

// The desktop window uses Tauri's native drag and drop, because the webview's own
// drop events never tell a page where a dropped file lives (and "Recent" needs
// the path). This turns the native events into ordinary DOM drag events on the
// element under the cursor, carrying File objects with a `path` property, so the
// existing drop handlers keep working unchanged.

function fileForPath(path) {
  const name = path.split(/[\\/]/).pop() || path;
  const file = new File([], name);
  Object.defineProperty(file, "path", { value: path });
  return file;
}

function dragEvent(type, target, position, transfer) {
  const scale = window.devicePixelRatio || 1;
  const event = new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: position.x / scale,
    clientY: position.y / scale,
    dataTransfer: transfer
  });
  target.dispatchEvent(event);
}

export function installNativeFileDrop() {
  let transfer = null;
  let lastTarget = null;

  const targetAt = (position) => {
    const scale = window.devicePixelRatio || 1;
    return document.elementFromPoint(position.x / scale, position.y / scale) || document.body;
  };

  const moveTo = (position) => {
    const target = targetAt(position);
    if (target !== lastTarget) {
      if (lastTarget) dragEvent("dragleave", lastTarget, position, transfer);
      dragEvent("dragenter", target, position, transfer);
      lastTarget = target;
    }
    dragEvent("dragover", target, position, transfer);
  };

  const reset = () => {
    transfer = null;
    lastTarget = null;
  };

  getCurrentWebview().onDragDropEvent((event) => {
    const payload = event.payload;
    if (payload.type === "enter") {
      transfer = new DataTransfer();
      for (const path of payload.paths) transfer.items.add(fileForPath(path));
      lastTarget = null;
      moveTo(payload.position);
    } else if (payload.type === "over") {
      if (transfer) moveTo(payload.position);
    } else if (payload.type === "drop") {
      if (!transfer) return;
      const target = targetAt(payload.position);
      if (lastTarget && lastTarget !== target) dragEvent("dragleave", lastTarget, payload.position, transfer);
      dragEvent("drop", target, payload.position, transfer);
      reset();
    } else if (lastTarget) {
      dragEvent("dragleave", lastTarget, { x: 0, y: 0 }, transfer);
      reset();
    }
  }).catch(() => {});
}
