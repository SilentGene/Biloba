import { Group, Matrix, PointText, miterLimit } from "./shapes.js";

// Draws scene items on a canvas. Setting a canvas's state costs about as much as drawing, and
// thousands of neighbouring items share their styles, so only what differs from the item before
// is set.

/** @type {CanvasRenderingContext2D | null} */
let layerContext = null;

function canvasGradient(ctx, { destination, origin, radial, stops }) {
  const gradient = radial
    ? ctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, Math.hypot(destination.x - origin.x, destination.y - origin.y))
    : ctx.createLinearGradient(origin.x, origin.y, destination.x, destination.y);
  stops.forEach(([color, offset]) => gradient.addColorStop(offset, color.css));
  return gradient;
}

const paintStyle = (ctx, color) => (color.gradient ? canvasGradient(ctx, color.gradient) : color.css);

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {any[]} items drawn in this order
 * @param {Matrix} matrix from the items' coordinates to the canvas's pixels
 */
export function paintItems(ctx, items, matrix) {
  let current = null;
  let fill = null;
  let stroke = null;
  let width = NaN;
  let cap = "";
  let join = "";
  let dashes = null;
  let alpha = NaN;
  let font = "";
  let align = "";

  function setMatrix(next) {
    if (next === current) return;
    ctx.setTransform(next.a, next.b, next.c, next.d, next.tx, next.ty);
    current = next;
  }

  function setAlpha(next) {
    if (next === alpha) return;
    ctx.globalAlpha = next;
    alpha = next;
  }

  function setFill(color) {
    if (color === fill) return;
    ctx.fillStyle = paintStyle(ctx, color);
    fill = color;
  }

  function setStroke(item) {
    if (item.strokeColor !== stroke) {
      stroke = item.strokeColor;
      ctx.strokeStyle = paintStyle(ctx, stroke);
    }
    if (item.strokeWidth !== width) ctx.lineWidth = width = item.strokeWidth;
    if (item.strokeCap !== cap) ctx.lineCap = cap = item.strokeCap;
    if (item.strokeJoin !== join) ctx.lineJoin = join = item.strokeJoin;
    if (item.dashArray !== dashes) {
      dashes = item.dashArray;
      ctx.setLineDash(dashes);
    }
  }

  function paintText(item, base) {
    if (!item.content || !item.fillColor || !(item.fillColor.alpha > 0)) return;
    setMatrix(base.appended(item.matrix));
    setAlpha(Math.min(1, item.opacity));
    setFill(item.fillColor);
    if (item.font !== font) ctx.font = font = item.font;
    if (item.justification !== align) ctx.textAlign = align = item.justification;
    item.lines.forEach((line, index) => ctx.fillText(line, 0, index * item.leading));
  }

  function paintShape(item, base) {
    const filled = item.hasFill();
    const stroked = item.hasStroke();
    if (!filled && !stroked) return;
    if (filled && stroked && item.opacity < 1) {
      paintLayer(ctx, item, base);
      return;
    }
    setMatrix(base);
    setAlpha(Math.min(1, item.opacity));
    ctx.beginPath();
    item.trace(ctx);
    if (filled) {
      setFill(item.fillColor);
      ctx.fill();
    }
    if (stroked) {
      setStroke(item);
      ctx.stroke();
    }
  }

  function paint(list, base) {
    for (const item of list) {
      if (!item.visible || item.opacity === 0) continue;
      if (item instanceof Group) paint(item.children, item.matrix.isIdentity() ? base : base.appended(item.matrix));
      else if (item instanceof PointText) paintText(item, base);
      else paintShape(item, base);
    }
  }

  ctx.save();
  ctx.miterLimit = miterLimit;
  paint(items, matrix);
  ctx.restore();
}

// A half-transparent shape with a fill and a stroke is drawn opaque on a canvas of its own first,
// so the fill does not show through the stroke.
function paintLayer(ctx, item, matrix) {
  const box = matrix.applyToBox(item.strokeBounds);
  const left = Math.max(0, Math.floor(box.left) - 1);
  const top = Math.max(0, Math.floor(box.top) - 1);
  const width = Math.min(ctx.canvas.width, Math.ceil(box.right) + 1) - left;
  const height = Math.min(ctx.canvas.height, Math.ceil(box.bottom) + 1) - top;
  if (!(width > 0 && height > 0)) return;
  layerContext ??= document.createElement("canvas").getContext("2d");
  const { canvas } = layerContext;
  // Setting a size also clears the canvas.
  canvas.width = width;
  canvas.height = height;
  const { opacity } = item;
  item.opacity = 1;
  paintItems(layerContext, [item], Matrix.translation(-left, -top).appended(matrix));
  item.opacity = opacity;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = opacity;
  ctx.drawImage(canvas, left, top);
  ctx.restore();
}
