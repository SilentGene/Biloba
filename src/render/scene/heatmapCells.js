import { formatBarValue, heatmapRowSpacing, readableTextColor } from "../../datasets/tracks.js";
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";

// Heatmap cells and their values, rectangular and circular.
export function createHeatmapCellDrawing({ addContent, drawRadialProjectedCell, drawText, leafGap, radialLeafAngularGap, scope, settings }) {
  function heatmapCellMetrics(dataset, options = {}) {
    const cellConfig = dataset.config?.cell || {};
    const rowSpacing = heatmapRowSpacing(cellConfig);
    const shape = String(heatmapConfigValue(cellConfig, "shape", "rectangle")).toLowerCase();
    const widthFactor = Math.max(0.1, heatmapConfigNumber(cellConfig, "width_factor", 1));
    const baseHeight = Math.max(Math.min(4, leafGap), leafGap - rowSpacing);
    const maxTangentialWidth = options.trackRadius
      ? Math.max(4, options.trackRadius * radialLeafAngularGap() - rowSpacing)
      : Infinity;
    const height = Math.min(baseHeight, maxTangentialWidth);
    const width = ["rectangle", "rectangle_rounded"].includes(shape)
      ? Math.max(4, height * widthFactor)
      : height;
    const borderWidth = Math.max(0, heatmapConfigNumber(cellConfig, "border_width", 0));
    return {
      shape,
      width,
      height,
      radius: Math.min(width, height) / 2,
      borderWidth,
      borderColor: heatmapConfigValue(cellConfig, "border_color", "#000000")
    };
  }

  function drawHeatmapValue(value, point, fillColor, dataset, fontSize) {
    const valueConfig = dataset.config?.value || {};
    if (!heatmapConfigBoolean(valueConfig, "show_values", false)) return;
    const label = formatBarValue(value, valueConfig);
    if (!label) return;
    const autoColor = heatmapConfigBoolean(valueConfig, "value_auto_color", true);
    drawText(label, [point[0], point[1] + fontSize * 0.34], {
      fillColor: autoColor ? readableTextColor(fillColor) : settings.labelColor,
      fontSize,
      fontFamily: settings.labelFont,
      justification: "center"
    });
  }

  function drawRectangularHeatmapCell(centerX, centerY, fillColor, value, dataset) {
    const metrics = heatmapCellMetrics(dataset);
    if (metrics.shape === "circle") {
      const circle = new scope.Path.Circle({
        center: [centerX, centerY],
        radius: metrics.radius,
        fillColor,
        strokeColor: metrics.borderWidth > 0 ? metrics.borderColor : null,
        strokeWidth: metrics.borderWidth
      });
      addContent(circle);
    } else if (metrics.shape === "triangle") {
      const triangle = new scope.Path.RegularPolygon(new scope.Point(centerX, centerY), 3, metrics.radius);
      triangle.rotate(-90, new scope.Point(centerX, centerY));
      triangle.fillColor = fillColor;
      triangle.strokeColor = metrics.borderWidth > 0 ? metrics.borderColor : null;
      triangle.strokeWidth = metrics.borderWidth;
      addContent(triangle);
    } else {
      addContent(new scope.Path.Rectangle({
        from: [centerX - metrics.width / 2, centerY - metrics.height / 2],
        to: [centerX + metrics.width / 2, centerY + metrics.height / 2],
        radius: metrics.shape === "rectangle_rounded" ? Math.min(4, Math.min(metrics.width, metrics.height) / 3) : 0,
        fillColor,
        strokeColor: metrics.borderWidth > 0 ? metrics.borderColor : null,
        strokeWidth: metrics.borderWidth
      }));
    }
    drawHeatmapValue(value, [centerX, centerY], fillColor, dataset, Math.max(5, Math.min(metrics.height * 0.62, settings.labelSize * 0.65)));
  }

  function drawRadialHeatmapCell(center, direction, fillColor, value, dataset, options = {}) {
    const metrics = heatmapCellMetrics(dataset, options);
    const halfWidth = metrics.width / 2;
    const halfHeight = metrics.height / 2;
    const [dirX, dirY] = direction;
    const tangent = [-dirY, dirX];
    if (metrics.shape === "circle") {
      addContent(new scope.Path.Circle({
        center,
        radius: metrics.radius,
        fillColor,
        strokeColor: metrics.borderWidth > 0 ? metrics.borderColor : null,
        strokeWidth: metrics.borderWidth
      }));
    } else if (metrics.shape === "triangle") {
      const points = [
        [center[0] + dirX * halfHeight, center[1] + dirY * halfHeight],
        [center[0] - tangent[0] * halfWidth - dirX * halfHeight, center[1] - tangent[1] * halfWidth - dirY * halfHeight],
        [center[0] + tangent[0] * halfWidth - dirX * halfHeight, center[1] + tangent[1] * halfWidth - dirY * halfHeight]
      ];
      const cell = new scope.Path();
      points.forEach((point) => cell.add(new scope.Point(point)));
      cell.closed = true;
      cell.fillColor = fillColor;
      cell.strokeColor = metrics.borderWidth > 0 ? metrics.borderColor : null;
      cell.strokeWidth = metrics.borderWidth;
      addContent(cell);
    } else if (Number.isFinite(options.angle) && Number.isFinite(options.trackRadius)) {
      drawRadialProjectedCell(options.angle, options.trackRadius, metrics, fillColor, options);
    } else {
      const points = [
        [center[0] - tangent[0] * halfWidth - dirX * halfHeight, center[1] - tangent[1] * halfWidth - dirY * halfHeight],
        [center[0] + tangent[0] * halfWidth - dirX * halfHeight, center[1] + tangent[1] * halfWidth - dirY * halfHeight],
        [center[0] + tangent[0] * halfWidth + dirX * halfHeight, center[1] + tangent[1] * halfWidth + dirY * halfHeight],
        [center[0] - tangent[0] * halfWidth + dirX * halfHeight, center[1] - tangent[1] * halfWidth + dirY * halfHeight]
      ];
      const cell = new scope.Path();
      points.forEach((point) => cell.add(new scope.Point(point)));
      cell.closed = true;
      cell.fillColor = fillColor;
      cell.strokeColor = metrics.borderWidth > 0 ? metrics.borderColor : null;
      cell.strokeWidth = metrics.borderWidth;
      addContent(cell);
    }
    drawHeatmapValue(value, center, fillColor, dataset, Math.max(5, Math.min(metrics.height * 0.55, settings.labelSize * 0.6)));
  }

  return { drawRadialHeatmapCell, drawRectangularHeatmapCell };
}
