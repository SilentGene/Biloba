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

  function drawBinarySymbol(dataset, point, value, columnIndex) {
    if (value !== 0 && value !== 1) return;
    const metrics = binarySymbolMetrics(dataset, leafGap);
    const radius = metrics.radius;
    const palette = binaryColorPalette(dataset.config?.symbol || {});
    const color = palette[columnIndex % palette.length] || dataset.color || datasetTypeColor("BINARY");
    const shape = binaryShapeName(dataset, columnIndex);
    const fillColor = value === 1 ? color : "#ffffff";
    const strokeWidth = metrics.borderWidth;
    const strokeColor = color;
    const rotation = binaryShapeRotation(shape);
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
      star.rotate(-90, new scope.Point(point));
      addContent(star);
      return;
    }
    if (shape === "checkmark") {
      drawBinaryGlyphStroke([
        [-radius * 0.78, radius * 0.02],
        [-radius * 0.18, radius * 0.68],
        [radius * 0.84, -radius * 0.72]
      ], point, strokeColor, Math.max(strokeWidth, radius * 0.34), value === 0);
      return;
    }
    if (shape === "cross") {
      const glyphWidth = Math.max(strokeWidth, radius * 0.26);
      drawBinaryGlyphStroke([[-radius * 0.72, -radius * 0.72], [radius * 0.72, radius * 0.72]], point, strokeColor, glyphWidth, value === 0);
      drawBinaryGlyphStroke([[-radius * 0.72, radius * 0.72], [radius * 0.72, -radius * 0.72]], point, strokeColor, glyphWidth, value === 0);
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
    addContent(new scope.Path.Rectangle({
      from: [point[0] - radius, point[1] - radius],
      to: [point[0] + radius, point[1] + radius],
      radius: Math.min(1, radius * 0.12),
      fillColor,
      strokeColor: strokeWidth > 0 ? strokeColor : null,
      strokeWidth
    }));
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
      if (!attached) drawBarColumnLabel(dataset, column, trackOffset, metrics.size);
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
        drawBinarySymbol(dataset, radialTrackPoint(pos.angle, radialTrackRadiusAtOffset(centerOffset, 0) + (attached ? radialLeafStartRadius(leaf) - radialTrackRadiusAtOffset(0, 0) : 0)), value, columnIndex);
      });
    });
  }

  return { drawBinaryDataset };
}
