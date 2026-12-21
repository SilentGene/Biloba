import { coloredStripRowConfig, readableTextColor } from "../../datasets/tracks.js";
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";
import { labelOffsetFromConfig } from "./labelOffset.js";

// Colored strip labels and shapes.
export function createColoredStripShapes({ addContent, drawLine, drawText, isRectangular, offsetLabelPoint, radialTrackPoint, scope, settings }) {
  function coloredStripLabelOptions(dataset, row, center, fillColor, options = {}) {
    const labelConfig = coloredStripRowConfig(dataset, row).label || {};
    if (!heatmapConfigBoolean(labelConfig, "show_labels", true) || !row.label) return null;
    const fontSize = Math.max(1, heatmapConfigNumber(labelConfig, "label_font_size", 10));
    const position = String(heatmapConfigValue(labelConfig, "label_position", "inside")).toLowerCase() === "outside" ? "outside" : "inside";
    const offset = labelOffsetFromConfig(labelConfig, "label");
    const rotation = heatmapConfigNumber(labelConfig, "label_rotation", 90);
    const autoColor = position === "inside" && heatmapConfigBoolean(labelConfig, "label_color_auto", false);
    const fill = autoColor ? readableTextColor(fillColor) : heatmapConfigValue(labelConfig, "label_color", "#000000");
    // Outside labels keep a fixed gap between the strip and the label's near edge, whatever the
    // rotation or text length: the text is anchored at its near end (left/right justified) and only
    // the font height is compensated, so no text width is needed.
    const textHeight = fontSize * 1.2;
    const gap = Math.max(2, fontSize * 0.35);
    // Direction of the text and outward direction (unit vectors); returns anchor justification and extra offset.
    function outsideAnchor(textDegrees, ux, uy) {
      const radians = (textDegrees * Math.PI) / 180;
      const along = Math.cos(radians) * ux + Math.sin(radians) * uy;
      const across = -Math.sin(radians) * ux + Math.cos(radians) * uy;
      const justification = along > 1e-3 ? "left" : along < -1e-3 ? "right" : "center";
      return { justification, offset: gap + (textHeight / 2) * Math.abs(across) };
    }
    if (isRectangular) {
      const anchor = position === "outside" ? outsideAnchor(rotation, 1, 0) : null;
      const x = anchor ? options.outerX + anchor.offset : center[0];
      const point = offsetLabelPoint([x, center[1]], offset);
      return {
        point,
        fillColor: fill,
        fontSize,
        justification: anchor ? anchor.justification : "center",
        rotation,
        rotationCenter: point
      };
    }
    const radialRotation = (options.angle * 180) / Math.PI + (settings.radialClockwise ? 90 : -90) + rotation - 90;
    const normalized = ((radialRotation % 360) + 360) % 360;
    const finalRotation = normalized > 90 && normalized < 270 ? radialRotation + 180 : radialRotation;
    let anchor = null;
    if (position === "outside") {
      const base = radialTrackPoint(options.angle, options.outerRadius);
      const ahead = radialTrackPoint(options.angle, options.outerRadius + 1);
      const length = Math.hypot(ahead[0] - base[0], ahead[1] - base[1]) || 1;
      anchor = outsideAnchor(finalRotation, (ahead[0] - base[0]) / length, (ahead[1] - base[1]) / length);
    }
    const radius = anchor ? options.outerRadius + anchor.offset : options.centerRadius;
    const point = offsetLabelPoint(radialTrackPoint(options.angle, radius), offset);
    return {
      point,
      fillColor: fill,
      fontSize,
      justification: anchor ? anchor.justification : "center",
      rotation: finalRotation,
      rotationCenter: point
    };
  }

  function drawColoredStripLabel(dataset, row, center, fillColor, options = {}) {
    const labelOptions = coloredStripLabelOptions(dataset, row, center, fillColor, options);
    if (!labelOptions) return;
    drawText(row.label, [labelOptions.point[0], labelOptions.point[1] + labelOptions.fontSize * 0.34], {
      fillColor: labelOptions.fillColor,
      fontSize: labelOptions.fontSize,
      fontFamily: settings.labelFont,
      justification: labelOptions.justification,
      rotation: labelOptions.rotation,
      rotationCenter: labelOptions.rotationCenter
    });
  }

  function drawRadialColoredStripSector(startAngle, endAngle, innerRadius, outerRadius, fillColor, borderWidth, borderColor) {
    const delta = endAngle - startAngle;
    const steps = Math.max(8, Math.ceil(Math.abs(delta) / (Math.PI / 90)));
    const path = new scope.Path();
    for (let index = 0; index <= steps; index++) {
      const angle = startAngle + (delta * index) / steps;
      path.add(new scope.Point(radialTrackPoint(angle, innerRadius)));
    }
    for (let index = steps; index >= 0; index--) {
      const angle = startAngle + (delta * index) / steps;
      path.add(new scope.Point(radialTrackPoint(angle, outerRadius)));
    }
    path.closed = true;
    path.fillColor = fillColor;
    path.strokeColor = borderWidth > 0 ? borderColor : null;
    path.strokeWidth = borderWidth;
    addContent(path);
  }

  function drawRadialStrokeArc(startAngle, endAngle, radius, options = {}) {
    const delta = endAngle - startAngle;
    const steps = Math.max(8, Math.ceil(Math.abs(delta) / (Math.PI / 90)));
    const path = new scope.Path();
    for (let index = 0; index <= steps; index += 1) {
      const angle = startAngle + (delta * index) / steps;
      path.add(new scope.Point(radialTrackPoint(angle, radius)));
    }
    path.strokeColor = options.strokeColor || "#000000";
    path.strokeWidth = options.strokeWidth ?? 1;
    path.strokeCap = options.strokeCap || "square";
    path.fillColor = null;
    addContent(path);
    return path;
  }

  function drawRectangularColoredStripShape(style, innerX, outerX, top, bottom, color, lineWidth, borderWidth, borderColor, labelEnds = null) {
    if (style === "box") {
      addContent(new scope.Path.Rectangle({
        from: [innerX, top],
        to: [outerX, bottom],
        fillColor: color,
        strokeColor: borderWidth > 0 ? borderColor : null,
        strokeWidth: borderWidth
      }));
      return;
    }

    const centerX = (innerX + outerX) / 2;
    if (style === "line") {
      drawLine([centerX, top], [centerX, bottom], {
        strokeColor: color,
        strokeWidth: lineWidth,
        strokeCap: "square"
      });
      return;
    }

    const path = new scope.Path();
    const midY = (top + bottom) / 2;
    if (style === "square bracket" || style === "extended square bracket") {
      path.moveTo(new scope.Point(style === "extended square bracket" ? labelEnds?.[0] ?? innerX : innerX, top));
      path.lineTo(new scope.Point(outerX, top));
      path.lineTo(new scope.Point(outerX, bottom));
      path.lineTo(new scope.Point(style === "extended square bracket" ? labelEnds?.[1] ?? innerX : innerX, bottom));
    } else {
      path.moveTo(new scope.Point(innerX, top));
      path.cubicCurveTo(
        new scope.Point(outerX, top),
        new scope.Point(innerX, midY),
        new scope.Point(outerX, midY)
      );
      path.cubicCurveTo(
        new scope.Point(innerX, midY),
        new scope.Point(outerX, bottom),
        new scope.Point(innerX, bottom)
      );
    }
    path.strokeColor = color;
    path.strokeWidth = lineWidth;
    path.strokeCap = "square";
    path.fillColor = null;
    addContent(path);
  }

  return {
    drawColoredStripLabel, drawRadialColoredStripSector, drawRadialStrokeArc,
    drawRectangularColoredStripShape
  };
}
