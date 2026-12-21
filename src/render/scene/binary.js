import { binaryColorPalette, binarySymbolShapes } from "../../datasets/config.js";
import { binarySymbolMetrics } from "../../datasets/tracks.js";
import { datasetTypeColor } from "../../datasets/parse.js";

// Binary (presence/absence) symbol tracks.
export function createBinaryDrawing({
  addContent, drawBarColumnLabel, heatmapRowForLeaf, isRectangular, isUnrooted, leafGap,
  leafHeatmapRowMap, leaves, positions, radialTrackPoint, radialTrackRadiusAtOffset,
  radialLeafStartRadius, rectDatasetStartX, rectLeafStartX, rectPoint, scope
}) {
  function binaryShapeName(dataset, columnIndex) {
    const shapes = binarySymbolShapes(dataset.config?.symbol || {});
    return shapes.length ? shapes[columnIndex % shapes.length] : "square";
  }

  function binaryShapeRotation(shape) {
    if (shape.endsWith("-down")) return 180;
    if (shape.endsWith("-left")) return -90;
    if (shape.endsWith("-right")) return 90;
    return 0;
  }

  function drawBinaryPolygon(points, center, fillColor, strokeColor, strokeWidth, rotation = 0) {
    const shape = new scope.Path();
    points.forEach((point) => shape.add(new scope.Point(center[0] + point[0], center[1] + point[1])));
    shape.closed = true;
    shape.fillColor = fillColor;
    shape.strokeColor = strokeWidth > 0 ? strokeColor : null;
    shape.strokeWidth = strokeWidth;
    if (rotation) shape.rotate(rotation, new scope.Point(center));
    addContent(shape);
  }

  function drawBinaryStroke(points, center, strokeColor, strokeWidth, rotation = 0) {
    const shape = new scope.Path();
    points.forEach((point, index) => {
      const translated = new scope.Point(center[0] + point[0], center[1] + point[1]);
      if (index === 0) shape.moveTo(translated);
      else shape.lineTo(translated);
    });
    shape.strokeColor = strokeColor;
    shape.strokeWidth = Math.max(1, strokeWidth);
    shape.strokeCap = "round";
    shape.strokeJoin = "round";
    shape.fillColor = null;
    if (rotation) shape.rotate(rotation, new scope.Point(center));
    addContent(shape);
  }

  function drawBinaryGlyphStroke(points, center, strokeColor, strokeWidth, hollow = false, rotation = 0) {
    drawBinaryStroke(points, center, strokeColor, strokeWidth, rotation);
    if (!hollow) return;
    const innerWidth = Math.max(1, strokeWidth - Math.max(1, strokeWidth * 0.42));
    drawBinaryStroke(points, center, "#ffffff", innerWidth, rotation);
  }

  // `turn`: degrees to turn the symbol by. In circular layouts it is the direction of the tip's
  // radius, so a symbol is drawn as in the rectangular layout (where the track runs to the right)
  // and turned with its tip: squares follow the ring like heatmap cells and
  // right-pointing shapes point outward. A checkmark is turned the other way up where it would
  // stand on its head.
  function drawBinarySymbol(dataset, point, value, columnIndex, turn = 0) {
    if (value !== 0 && value !== 1) return;
    const metrics = binarySymbolMetrics(dataset, leafGap);
    const radius = metrics.radius;
    const palette = binaryColorPalette(dataset.config?.symbol || {});
    const color = palette[columnIndex % palette.length] || dataset.color || datasetTypeColor("BINARY");
    const shape = binaryShapeName(dataset, columnIndex);
    const fillColor = value === 1 ? color : "#ffffff";
    const strokeWidth = metrics.borderWidth;
    const strokeColor = color;
    const rotation = binaryShapeRotation(shape) + turn;
    if (shape === "circle") {
      addContent(new scope.Path.Circle({
        center: point,
        radius,
        fillColor,
        strokeColor: strokeWidth > 0 ? strokeColor : null,
        strokeWidth
      }));
      return;
    }
    if (shape === "star") {
      const star = new scope.Path.Star(new scope.Point(point), 5, radius * 0.46, radius);
      star.fillColor = fillColor;
      star.strokeColor = strokeWidth > 0 ? strokeColor : null;
      star.strokeWidth = strokeWidth;
      // Path.Star starts with an inner point at the top. Rectangular: one tip straight up.
      // Circular: one tip along the tip's radius, pointing outward.
      star.rotate(isRectangular ? -36 : -90 + turn, new scope.Point(point));
      addContent(star);
      return;
    }
    if (shape === "checkmark") {
      const normalized = ((turn % 360) + 360) % 360;
      const upright = normalized > 90 && normalized < 270 ? turn + 180 : turn;
      drawBinaryGlyphStroke([
        [-radius * 0.78, radius * 0.02],
        [-radius * 0.18, radius * 0.68],
        [radius * 0.84, -radius * 0.72]
      ], point, strokeColor, Math.max(strokeWidth, radius * 0.34), value === 0, upright);
      return;
    }
    if (shape === "cross") {
      const glyphWidth = Math.max(strokeWidth, radius * 0.26);
      drawBinaryGlyphStroke([[-radius * 0.72, -radius * 0.72], [radius * 0.72, radius * 0.72]], point, strokeColor, glyphWidth, value === 0, turn);
      drawBinaryGlyphStroke([[-radius * 0.72, radius * 0.72], [radius * 0.72, -radius * 0.72]], point, strokeColor, glyphWidth, value === 0, turn);
      return;
    }
    if (shape.startsWith("arrow")) {
      drawBinaryPolygon([
        [0, -radius],
        [radius * 0.9, -radius * 0.02],
        [radius * 0.34, -radius * 0.02],
        [radius * 0.34, radius],
        [-radius * 0.34, radius],
        [-radius * 0.34, -radius * 0.02],
        [-radius * 0.9, -radius * 0.02]
      ], point, fillColor, strokeColor, strokeWidth, rotation);
      return;
    }
    if (shape.startsWith("triangle") || shape === "triangle") {
      drawBinaryPolygon([
        [0, -radius],
        [radius * 0.94, radius * 0.72],
        [-radius * 0.94, radius * 0.72]
      ], point, fillColor, strokeColor, strokeWidth, rotation);
      return;
    }
    const square = new scope.Path.Rectangle({
      from: [point[0] - radius, point[1] - radius],
      to: [point[0] + radius, point[1] + radius],
      radius: Math.min(1, radius * 0.12),
      fillColor,
      strokeColor: strokeWidth > 0 ? strokeColor : null,
      strokeWidth
    });
    if (turn) square.rotate(turn, new scope.Point(point));
    addContent(square);
  }

  // The direction of the radius through `angle` on screen, in degrees.
  function radialDirectionDegrees(angle) {
    const [x0, y0] = radialTrackPoint(angle, 1);
    const [x1, y1] = radialTrackPoint(angle, 2);
    return (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  }

  // `attached`: each row starts right behind its own tip label so there are
  // no aligned column names.
  function drawBinaryDataset(dataset, trackStart, attached = false) {
    if (isUnrooted) return;
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const metrics = binarySymbolMetrics(dataset, leafGap);
    const step = metrics.size + metrics.spacing;
    columns.forEach((column, columnIndex) => {
      const trackOffset = trackStart + columnIndex * step;
      const centerOffset = trackOffset + metrics.size / 2;
      // Symbols have a fixed size and can reach past the first tip's sector.
      if (!attached) drawBarColumnLabel(dataset, column, trackOffset, metrics.size, metrics.radius + metrics.borderWidth / 2);
      leaves.forEach((leaf) => {
        if (leaf.collapsed) return;
        const row = heatmapRowForLeaf(leaf, rowMap);
        const value = row?.values?.[column];
        const pos = positions.get(leaf.id);
        if (!row || !pos || value === -1 || value === null || value === undefined) return;
        if (isRectangular) {
          const [, y] = rectPoint(pos);
          drawBinarySymbol(dataset, [(attached ? rectLeafStartX(leaf) : rectDatasetStartX) + centerOffset, y], value, columnIndex);
          return;
        }
        const radius = radialTrackRadiusAtOffset(centerOffset, 0) + (attached ? radialLeafStartRadius(leaf) - radialTrackRadiusAtOffset(0, 0) : 0);
        drawBinarySymbol(dataset, radialTrackPoint(pos.angle, radius), value, columnIndex, radialDirectionDegrees(pos.angle));
      });
    });
  }

  return { drawBinaryDataset };
}
