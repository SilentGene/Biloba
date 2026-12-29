import { formatHeatmapValue, readableTextColor, trackNameLift } from "../../datasets/tracks.js";
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";
import { labelOffsetFromConfig } from "./labelOffset.js";

// Bar chart value and column labels.
export function createBarLabelDrawing({
  drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, drawText, isRectangular, leafGap, offsetLabelPoint,
  radialHeatmapBoundaryAngle, radialTrackPoint, radialTrackRadiusAtOffset, rectDatasetStartX,
  rowsTop, settings
}) {
  function drawBarValueLabel(dataset, value, point, fillColor, options = {}) {
    const valueConfig = dataset.config?.value || {};
    if (!heatmapConfigBoolean(valueConfig, "show_values", false)) return;
    const label = formatHeatmapValue(value, valueConfig);
    if (!label) return;
    const fontSize = Math.max(1, heatmapConfigNumber(valueConfig, "value_font_size", 10));
    const autoColor = heatmapConfigBoolean(valueConfig, "value_color_auto", true);
    const rotation = heatmapConfigNumber(valueConfig, "value_rotation", 0);
    const position = String(heatmapConfigValue(valueConfig, "value_position", "inside-center") || "inside-center").toLowerCase();
    const outside = position.startsWith("outside");
    const fill = autoColor && !outside ? readableTextColor(fillColor) : heatmapConfigValue(valueConfig, "value_color", "#000000");
    const pad = Math.max(2, fontSize * 0.55);
    let anchor = point;
    if (isRectangular && Number.isFinite(options.startX) && Number.isFinite(options.endX)) {
      const minX = Math.min(options.startX, options.endX);
      const maxX = Math.max(options.startX, options.endX);
      const y = Number.isFinite(options.centerY) ? options.centerY : point[1];
      let x = (minX + maxX) / 2;
      if (position.includes("bottom")) x = outside ? minX - pad : minX + pad;
      if (position.includes("top")) x = outside ? maxX + pad : maxX - pad;
      anchor = [x, y];
    } else if (!isRectangular && Number.isFinite(options.innerRadius) && Number.isFinite(options.outerRadius) && Number.isFinite(options.angle)) {
      const innerRadius = Math.min(options.innerRadius, options.outerRadius);
      const outerRadius = Math.max(options.innerRadius, options.outerRadius);
      let radius = (innerRadius + outerRadius) / 2;
      if (position.includes("bottom")) radius = outside ? innerRadius - pad : innerRadius + pad;
      if (position.includes("top")) radius = outside ? outerRadius + pad : outerRadius - pad;
      anchor = radialTrackPoint(options.angle, Math.max(0, radius));
    }
    const shiftedPoint = offsetLabelPoint(anchor, labelOffsetFromConfig(valueConfig, "value"));
    drawText(label, [shiftedPoint[0], shiftedPoint[1] + (isRectangular ? fontSize * 0.34 : 0)], {
      fillColor: fill,
      fontSize,
      fontFamily: settings.labelFont,
      justification: "center",
      rotation: isRectangular ? rotation : (options.rotation || 0) + rotation,
      rotationCenter: shiftedPoint
    });
  }

  // A name written before the first tip of a track (or of one column of it): above it in the
  // rectangular layout, in the circle's opening past the first tip in circular ones, kept clear of
  // the track. `rotation`: degrees clockwise from upright along the column
  // (rectangular) or from along the ring (circular). `markHalfWidth` as in
  // drawRadialHeatmapColumnName. `clearance`: pixels more to keep at least above the tips in the rectangular
  // layout (a bar chart's value axis drawn there); `radialSide`: "bottom" writes it past the last
  // tip instead in circular layouts (where the first tip's side has that axis). `offset` ({ x, y },
  // see labelOffset.js) moves it from there.
  function drawTrackTitle(text, trackOffset, trackWidth, { fillColor, fontSize, markHalfWidth = 0, rotation, offset, clearance = 0, radialSide = "top" }) {
    const centerOffset = trackOffset + trackWidth / 2;
    if (isRectangular) {
      const x = rectDatasetStartX + centerOffset;
      drawAlignedHeatmapColumnName(text, x, rowsTop - 8 - Math.max(clearance, trackNameLift(leafGap, settings)), "top", { fillColor, fontSize, offset, rotation });
      return;
    }
    const radius = radialTrackRadiusAtOffset(centerOffset, 0);
    drawRadialHeatmapColumnName(text, radius, radialHeatmapBoundaryAngle(radialSide), radialSide, { fillColor, fontSize, markHalfWidth, offset, rotation });
  }

  function drawBarColumnLabel(dataset, column, trackOffset, trackWidth, markHalfWidth = 0, placement = {}) {
    const labelConfig = dataset.config?.label || {};
    if (!heatmapConfigBoolean(labelConfig, "show_labels", true)) return;
    drawTrackTitle(column, trackOffset, trackWidth, {
      fillColor: heatmapConfigValue(labelConfig, "label_color", "#000000"),
      fontSize: Math.max(1, heatmapConfigNumber(labelConfig, "label_font_size", 10)),
      markHalfWidth,
      rotation: heatmapConfigNumber(labelConfig, "label_rotation", 0),
      offset: labelOffsetFromConfig(labelConfig, "label"),
      ...placement
    });
  }

  return { drawBarColumnLabel, drawBarValueLabel, drawTrackTitle };
}
