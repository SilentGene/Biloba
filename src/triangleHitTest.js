// Include the visible fill and a small tolerance around thin or degenerate edges.
export function hitTriangle(point, vertices, padding = 0) {
  if (!vertices || vertices.length !== 3) return false;
  const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const area = cross(vertices[0], vertices[1], vertices[2]);
  const sides = vertices.map((a, index) => cross(a, vertices[(index + 1) % 3], point));
  if (Math.abs(area) > 1e-9 && (sides.every((value) => value >= 0) || sides.every((value) => value <= 0))) return true;
  return vertices.some((a, index) => {
    const b = vertices[(index + 1) % 3];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared)) : 0;
    return Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy) <= padding;
  });
}
