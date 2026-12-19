import { useEffect, useRef, useState } from "react";

// width / height: the frame's size when it opens; minWidth / minHeight: how small it can be resized.
export function DraggableModalFrame({ children, resetKey, width: startWidth = 860, height: startHeight = 680, minWidth = 560, minHeight = 380 }) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState(() => fittedSize(startWidth, startHeight));
  const dragRef = useRef(null);
  const resizeRef = useRef(null);

  useEffect(() => {
    setPosition({ x: 0, y: 0 });
    setSize(fittedSize(startWidth, startHeight));
  }, [resetKey, startWidth, startHeight]);

  function beginDrag(event) {
    if (event.button !== 0 || !event.target.closest(".ant-modal-header") || event.target.closest("button")) return;
    const frame = event.currentTarget;
    const rect = frame.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
      minX: position.x - rect.right + 80,
      maxX: position.x + window.innerWidth - rect.left - 80,
      minY: position.y - rect.top + 8,
      maxY: position.y + window.innerHeight - rect.top - 48
    };
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function moveDrag(event) {
    const resize = resizeRef.current;
    if (resize?.pointerId === event.pointerId) {
      const deltaX = event.clientX - resize.startX;
      const deltaY = event.clientY - resize.startY;
      let width = resize.width;
      let height = resize.height;
      let x = resize.originX;
      let y = resize.originY;
      if (resize.direction.includes("e")) {
        width = Math.min(Math.max(resize.width + deltaX, minWidth), Math.max(minWidth, window.innerWidth - resize.left - 8));
      }
      if (resize.direction.includes("s")) {
        height = Math.min(Math.max(resize.height + deltaY, minHeight), Math.max(minHeight, window.innerHeight - resize.top - 8));
      }
      if (resize.direction.includes("w")) {
        width = Math.min(Math.max(resize.width - deltaX, minWidth), Math.max(minWidth, resize.right - 8));
        x = resize.originX + resize.width - width;
      }
      if (resize.direction.includes("n")) {
        height = Math.min(Math.max(resize.height - deltaY, minHeight), Math.max(minHeight, resize.bottom - 8));
        y = resize.originY + resize.height - height;
      }
      setSize({ width, height });
      setPosition({ x, y });
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPosition({
      x: Math.min(Math.max(drag.originX + event.clientX - drag.startX, drag.minX), drag.maxX),
      y: Math.min(Math.max(drag.originY + event.clientY - drag.startY, drag.minY), drag.maxY)
    });
  }

  function endDrag(event) {
    if (resizeRef.current?.pointerId === event.pointerId) {
      resizeRef.current = null;
      return;
    }
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function beginResize(event, direction) {
    if (event.button !== 0) return;
    const frame = event.currentTarget.parentElement;
    const rect = frame.getBoundingClientRect();
    resizeRef.current = {
      pointerId: event.pointerId,
      direction,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
      width: rect.width,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.stopPropagation();
    event.preventDefault();
  }

  return (
    <div
      className="draggable-modal-frame"
      style={{ width: size.width, height: size.height, transform: `translate(${position.x}px, ${position.y}px)` }}
      onPointerDown={beginDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {children}
      {["n", "ne", "e", "se", "s", "sw", "w", "nw"].map((direction) => (
        <span
          key={direction}
          className={`modal-resize-handle modal-resize-handle--${direction}`}
          onPointerDown={(event) => beginResize(event, direction)}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

// The opening size, at most the window less a margin.
function fittedSize(width, height) {
  return { width: Math.min(width, window.innerWidth - 24), height: Math.min(height, window.innerHeight - 24) };
}
