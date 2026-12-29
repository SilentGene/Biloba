// Rounded corners of the rectangular layout's "Rounded" variant. A child's branch leaves its
// parent's vertical line in a quarter circle instead of a right angle; the vertical line is
// shortened by the radius of its outermost children so it ends where their curves start.

// A quarter circle as a cubic Bézier: handle length relative to the radius.
const KAPPA = 0.5522847498;

// The largest corner radius, from the height of one tip slot on the canvas.
export function roundedCornerMaxRadius(slotHeight) {
  return Math.max(0, Number(slotHeight) || 0) * 0.75;
}

// Radius of the corner at `corner` between the parent's line (coming from `node`) and the
// branch to `end`: never longer than either side, so a short branch gets a small corner and a
// child level with its parent none.
export function roundedCornerRadius(node, corner, end, maxRadius) {
  const radius = Math.min(
    maxRadius,
    Math.hypot(corner[0] - node[0], corner[1] - node[1]),
    Math.hypot(end[0] - corner[0], end[1] - corner[1])
  );
  return radius > 0.01 ? radius : 0;
}

// The point `distance` from `from` towards `to`.
export function pointTowards(from, to, distance) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (!length) return [from[0], from[1]];
  const ratio = distance / length;
  return [from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio];
}

// Segments of a rounded branch: from the start of the curve on the parent's line, a quarter
// circle around `corner`, then straight on to `end`. `handleIn` / `handleOut` are relative to
// their point, as the segments of render/canvas/shapes.js take them.
export function roundedBranchSegments(curveStart, corner, end, radius) {
  const curveEnd = pointTowards(corner, end, radius);
  const handle = (from) => [(corner[0] - from[0]) * KAPPA, (corner[1] - from[1]) * KAPPA];
  return [
    { point: curveStart, handleIn: [0, 0], handleOut: handle(curveStart) },
    { point: curveEnd, handleIn: handle(curveEnd), handleOut: [0, 0] },
    { point: end, handleIn: [0, 0], handleOut: [0, 0] }
  ];
}
