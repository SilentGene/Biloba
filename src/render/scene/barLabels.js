import { formatHeatmapValue, readableTextColor } from "../../datasets/tracks.js";
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";

// Bar chart value and column labels.
export function createBarLabelDrawing({
  drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, drawText, isRectangular,
  radialHeatmapBoundaryAngle, radialTrackPoint, radialTrackRadiusAtOffset, rectDatasetStartX,
  rectTop, settings
}) {
  function drawBarValueLabel(dataset, value, point, fillColor, options = {}) {
    const valueConfig = dataset.config?.value || {};
    if (!heatmapConfigBoolean(valueConfig, "show_values", false)) return;
    const label = formatHeatmapValue(value, valueConfig);
    if (!label) return;
    const fontSize = Math.max(1, heatmapConfigNumber(valueConfig, "value_font_size", 10));
    const autoColor = heatmapConfigBoolean(valueConfig, "value_color_auto", true);
    const rotation = heatmapConfigNumber(valueConfig, "value_rotation", 0);
    const shift = heatmapConfigNumber(valueConfig, "value_shift", 0);
    const position = String(heatmapConfigValue(valueConfig, "value_position", "inside-center") || "inside-center").toLowerCase();
    const outside = position.startsWith("outside");
    const fill = autoColor && !outside ? readableTextColor(fillColor) : heatmapConfigValue(valueConfig, "value_color", "#000000");
    const pad = Math.max(2, fontSize * 0.55);
    let shiftedPoint = point;
    if (isRectangular && Number.isFinite(options.startX) && Number.isFinite(options.endX)) {
      const minX = Math.min(options.startX, options.endX);
      const maxX = Math.max(options.startX, options.endX);
      const y = Number.isFinite(options.centerY) ? options.centerY : point[1];
      let x = (minX + maxX) / 2;
      if (position.includes("bottom")) x = outside ? minX - pad - shift : minX + pad + shift;
      if (position.includes("top")) x = outside ? maxX + pad + shift : maxX - pad - shift;
      shiftedPoint = [x, y];
    } else if (!isRectangular && Number.isFinite(options.innerRadius) && Number.isFinite(options.outerRadius) && Number.isFinite(options.angle)) {
      const innerRadius = Math.min(options.innerRadius, options.outerRadius);
      const outerRadius = Math.max(options.innerRadius, options.outerRadius);
      let radius = (innerRadius + outerRadius) / 2;
      if (position.includes("bottom")) radius = outside ? innerRadius - pad - shift : innerRadius + pad + shift;
      if (position.includes("top")) radius = outside ? outerRadius + pad + shift : outerRadius - pad - shift;
      shiftedPoint = radialTrackPoint(options.angle, Math.max(0, radius));
    }
    drawText(label, [shiftedPoint[0], shiftedPoint[1] + (isRectangular ? fontSize * 0.34 : 0)], {
      fillColor: fill,
      fontSize,
      fontFamily: settings.labelFont,
      justification: "center",
      rotation: isRectangular ? rotation : (options.rotation || 0) + rotation,
      rotationCenter: shiftedPoint
    });
  }

  function drawBarColumnLabel(dataset, column, trackOffset, trackWidth) {
    const labelConfig = dataset.config?.label || {};
    if (!heatmapConfigBoolean(labelConfig, "show_labels", true)) return;
    const fontSize = Math.max(1, heatmapConfigNumber(labelConfig, "label_font_size", 10));
    const shift = heatmapConfigNumber(labelConfig, "label_shift", 0);
    const rotation = heatmapConfigNumber(labelConfig, "label_rotation", 90);
    const fillColor = heatmapConfigValue(labelConfig, "label_color", "#000000");
    const centerOffset = trackOffset + trackWidth / 2;
    if (isRectangular) {
      const x = rectDatasetStartX + centerOffset;
      drawAlignedHeatmapColumnName(column, x, rectTop - 8 - shift, "top", { fillColor, fontSize, rotation });
      return;
    }
    const radius = radialTrackRadiusAtOffset(centerOffset, 0) + shift;
    drawRadialHeatmapColumnName(column, radius, radialHeatmapBoundaryAngle("top"), "top", { fillColor, fontSize });
  }

  return { drawBarColumnLabel, drawBarValueLabel };
}
