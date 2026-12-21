import { heatmapConfigNumber } from "../../datasets/config.js";

// Text labels of datasets can be moved from where they are placed by `<prefix>_offset_x` and
// `<prefix>_offset_y` (screen pixels). In the rectangular layout x points right and y down. In the
// circular layout x points outward along the radius and y round the circle in the order of the
// tips, as y runs down the tips in the rectangular layout.

/** The offset `{ x, y }` a dataset config section gives for `<prefix>_offset_x` / `_y`. */
export function labelOffsetFromConfig(config, prefix) {
  return {
    x: heatmapConfigNumber(config || {}, `${prefix}_offset_x`, 0),
    y: heatmapConfigNumber(config || {}, `${prefix}_offset_y`, 0)
  };
}

/**
 * Moves a label's screen point by an offset. `radial`: the circular layout, centered at cx, cy
 * (anything else, unrooted included, moves by plain screen x and y).
 */
export function createLabelOffsetter({ cx, cy, radial, settings }) {
  return function offsetLabelPoint(point, offset) {
    const x = Number(offset?.x) || 0;
    const y = Number(offset?.y) || 0;
    if (!x && !y) return point;
    const dx = point[0] - cx;
    const dy = point[1] - cy;
    const length = Math.hypot(dx, dy);
    if (!radial || !length) return [point[0] + x, point[1] + y];
    const ux = dx / length;
    const uy = dy / length;
    // Angles grow clockwise on screen; the tips run that way when radialClockwise is on.
    const direction = settings.radialClockwise ? 1 : -1;
    return [
      point[0] + ux * x - uy * direction * y,
      point[1] + uy * x + ux * direction * y
    ];
  };
}
