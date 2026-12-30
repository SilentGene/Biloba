// Keeping the user's zoom and place when a setting stretches or turns the tree.
//
// A frame is what those settings do to the drawing: { cx, cy, rotation (degrees), scaleX, scaleY,
// rows }, where `rows` is { top, gap, count } in the rectangular layout and null in the others.

// Where a canvas point lies in the tree, whatever the frame.
function toTree([x, y], viewport, frame) {
  const radians = (-frame.rotation * Math.PI) / 180;
  const dx = (x - viewport.x) / viewport.scale - frame.cx;
  const dy = (y - viewport.y) / viewport.scale - frame.cy;
  const treeX = (dx * Math.cos(radians) - dy * Math.sin(radians)) / frame.scaleX;
  const treeY = (dx * Math.sin(radians) + dy * Math.cos(radians)) / frame.scaleY;
  return [treeX, frame.rows ? (treeY + frame.cy - frame.rows.top) / frame.rows.gap : treeY];
}

// The drawing coordinates of such a point.
function toDrawing(treeX, treeY, frame) {
  const radians = (frame.rotation * Math.PI) / 180;
  const dx = treeX * frame.scaleX;
  const dy = (frame.rows ? frame.rows.top + treeY * frame.rows.gap - frame.cy : treeY) * frame.scaleY;
  return [
    frame.cx + dx * Math.cos(radians) - dy * Math.sin(radians),
    frame.cy + dx * Math.sin(radians) + dy * Math.cos(radians)
  ];
}

export function sameFrame(a, b) {
  return a.rotation === b.rotation && a.scaleX === b.scaleX && a.scaleY === b.scaleY
    && a.rows?.gap === b.rows?.gap && a.rows?.count === b.rows?.count;
}

// The viewport with the same zoom that keeps what is at `center` (canvas pixels) there when the
// frame changes. When the number of rows changes (collapsing), rows are not comparable: it stays.
export function anchoredViewport(viewport, before, after, center) {
  if (sameFrame(before, after) || before.rows?.count !== after.rows?.count) return viewport;
  const [treeX, treeY] = toTree(center, viewport, before);
  const [x, y] = toDrawing(treeX, treeY, after);
  const next = { scale: viewport.scale, x: center[0] - x * viewport.scale, y: center[1] - y * viewport.scale };
  return Number.isFinite(next.x) && Number.isFinite(next.y) ? next : viewport;
}

// The view a tree tab was left at, `left` = { fitKey, frame, viewport, width, height }, for showing
// it again on a canvas that may have another size or with settings changed from another tree of the
// file; null when it was never shown, or shown in another layout, and has to be fitted.
export function returnedViewport(left, { fitKey, frame, width, height }) {
  if (!left || left.fitKey !== fitKey) return null;
  const { scale, x, y } = left.viewport;
  const centred = { scale, x: x + (width - left.width) / 2, y: y + (height - left.height) / 2 };
  return anchoredViewport(centred, left.frame, frame, [width / 2, height / 2]);
}

// How far the view can be zoomed out: to 12%, or until the whole tree fits into width × height.
export function smallestScale(bounds, width, height) {
  return Math.min(0.12, Math.max(0.0001, Math.min(width / bounds.width, height / bounds.height)));
}
