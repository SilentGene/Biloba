import { arrayMax, arrayMin } from "../../utils/numbers.js";
// Heatmap column names.
export function createHeatmapLabelDrawing({
  addContent, createText, drawText, leaves, positions, radialLeafAngularGap, radialTrackPoint, scope,
  settings
}) {
  function drawAlignedHeatmapColumnName(column, x, boundaryY, position, options) {
    const text = createText(column, [0, 0], {
      fillColor: options.fillColor,
      fontSize: options.fontSize,
      fontWeight: "bold",
      justification: "center"
    });
    const initialBounds = text.bounds;
    const radians = (options.rotation || 0) * (Math.PI / 180);
    const rotatePoint = (point) => ({
      x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
      y: point.x * Math.sin(radians) + point.y * Math.cos(radians)
    });
    const rotatedCorners = [
      rotatePoint({ x: initialBounds.left, y: initialBounds.top }),
      rotatePoint({ x: initialBounds.right, y: initialBounds.top }),
      rotatePoint({ x: initialBounds.left, y: initialBounds.bottom }),
      rotatePoint({ x: initialBounds.right, y: initialBounds.bottom })
    ];
    addContent(text);
    if (options.rotation) text.rotate(options.rotation, new scope.Point(0, 0));
    const normalizedRotation = ((options.rotation % 180) + 180) % 180;
    const isHorizontal = normalizedRotation === 0;
    const targetEdgeY = position === "bottom"
      ? arrayMin(rotatedCorners.map((corner) => corner.y))
      : arrayMax(rotatedCorners.map((corner) => corner.y));
    const centerX = (arrayMin(rotatedCorners.map((corner) => corner.x)) + arrayMax(rotatedCorners.map((corner) => corner.x))) / 2;
    const anchor = isHorizontal
      ? { x: centerX, y: targetEdgeY }
      : rotatedCorners
          .filter((corner) => Math.abs(corner.y - targetEdgeY) < 0.001)
          .sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
    text.translate(new scope.Point(x - anchor.x, boundaryY - anchor.y));
  }

  function radialHeatmapBoundaryAngle(position) {
    const visibleLeaves = leaves.filter((leaf) => !leaf.collapsed && Number.isFinite(positions.get(leaf.id)?.angle));
    if (!visibleLeaves.length) return position === "bottom" ? Math.PI / 2 : -Math.PI / 2;
    const direction = settings.radialClockwise ? 1 : -1;
    const gap = radialLeafAngularGap();
    const firstAngle = positions.get(visibleLeaves[0].id).angle;
    const lastAngle = positions.get(visibleLeaves[visibleLeaves.length - 1].id).angle;
    return position === "bottom"
      ? lastAngle + direction * gap / 2
      : firstAngle - direction * gap / 2;
  }

  function drawRadialHeatmapColumnName(column, radius, boundaryAngle, position, options) {
    const direction = settings.radialClockwise ? 1 : -1;
    const outsideDirection = position === "bottom" ? direction : -direction;
    // Without a distance (bar charts) the label sits fontSize * 0.8 beside the boundary. With one,
    // the label's nearest edge is `distance` pixels from the boundary, whatever its rotation.
    const extra = Number.isFinite(options.rotation) ? options.rotation : 0;
    let offset = options.fontSize * 0.8;
    if (Number.isFinite(options.distance)) {
      const probe = createText(column, [0, 0], { fontSize: options.fontSize, fontWeight: "bold", justification: "center" });
      const { width, height } = probe.bounds;
      probe.remove();
      const radians = extra * (Math.PI / 180);
      offset = options.distance + (width * Math.abs(Math.cos(radians)) + height * Math.abs(Math.sin(radians))) / 2;
    }
    const labelAngle = boundaryAngle + outsideDirection * (offset / Math.max(radius, 1));
    const point = radialTrackPoint(labelAngle, radius);
    let rotation = (labelAngle * 180) / Math.PI + (settings.radialClockwise ? 90 : -90);
    const normalized = ((rotation % 360) + 360) % 360;
    if (normalized > 90 && normalized < 270) rotation += 180;
    rotation += extra;
    drawText(column, point, {
      fillColor: options.fillColor,
      fontSize: options.fontSize,
      fontFamily: settings.labelFont,
      fontWeight: "bold",
      justification: "center",
      rotation,
      rotationCenter: point
    });
  }

  return { drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, radialHeatmapBoundaryAngle };
}
