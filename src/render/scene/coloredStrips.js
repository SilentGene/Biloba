import { coloredStripConfigTrackWidth, coloredStripRowConfig, coloredStripTrackWidth } from "../../datasets/tracks.js";
import { coloredStripStartPosition, coloredStripStyle, heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";
import { datasetTypeColor } from "../../datasets/parse.js";
import { arrayMax, arrayMin } from "../../utils/numbers.js";
import { labelOffsetFromConfig } from "./labelOffset.js";

// A whole colored strip dataset track.
export function createColoredStripDrawing({
  addContent, coloredStripEntries, cx, cy, drawColoredStripLabel, drawRadialColoredStripSector,
  drawRadialStrokeArc, drawTrackTitle, drawRectangularColoredStripShape, isRectangular, isUnrooted, leafGap, leaves,
  measuredLeafTextBounds, positions, radialLayoutScale, radialLeafAngularGap, radialTrackPoint,
  radialTrackRadiusAtOffset, rectDatasetStartX, rectPoint, scope, settings
}) {
  function drawRadialColoredStripShape(style, startAngle, endAngle, innerRadius, outerRadius, color, lineWidth, borderWidth, borderColor, labelRadii = null) {
    if (style === "box") {
      drawRadialColoredStripSector(startAngle, endAngle, innerRadius, outerRadius, color, borderWidth, borderColor);
      return;
    }

    const centerAngle = (startAngle + endAngle) / 2;
    const centerRadius = (innerRadius + outerRadius) / 2;
    if (style === "line") {
      drawRadialStrokeArc(startAngle, endAngle, centerRadius, {
        strokeColor: color,
        strokeWidth: lineWidth,
        strokeCap: "square"
      });
      return;
    }

    const path = new scope.Path();
    const startInner = radialTrackPoint(startAngle, innerRadius);
    const startOuter = radialTrackPoint(startAngle, outerRadius);
    const endOuter = radialTrackPoint(endAngle, outerRadius);
    const endInner = radialTrackPoint(endAngle, innerRadius);
    if (style === "square bracket" || style === "extended square bracket") {
      path.moveTo(new scope.Point(style === "extended square bracket" ? radialTrackPoint(startAngle, labelRadii?.[0] ?? innerRadius) : startInner));
      path.lineTo(new scope.Point(startOuter));
      const delta = endAngle - startAngle;
      const steps = Math.max(8, Math.ceil(Math.abs(delta) / (Math.PI / 90)));
      for (let index = 1; index <= steps; index += 1) {
        const angle = startAngle + (delta * index) / steps;
        path.add(new scope.Point(radialTrackPoint(angle, outerRadius)));
      }
      path.lineTo(new scope.Point(style === "extended square bracket" ? radialTrackPoint(endAngle, labelRadii?.[1] ?? innerRadius) : endInner));
    } else {
      const midOuter = radialTrackPoint(centerAngle, outerRadius);
      const midInner = radialTrackPoint(centerAngle, innerRadius);
      path.moveTo(new scope.Point(startInner));
      path.cubicCurveTo(new scope.Point(startOuter), new scope.Point(midInner), new scope.Point(midOuter));
      path.cubicCurveTo(new scope.Point(midInner), new scope.Point(endOuter), new scope.Point(endInner));
    }
    path.strokeColor = color;
    path.strokeWidth = lineWidth;
    path.strokeCap = "square";
    path.fillColor = null;
    addContent(path);
  }

  // The dataset's name, like a bar chart's (off unless show_name = true).
  function drawColoredStripTitle(dataset, trackStart) {
    const titleConfig = dataset.config?.title || {};
    const name = String(dataset.config?.general?.name || dataset.name || "").trim();
    if (!name || !heatmapConfigBoolean(titleConfig, "show_name", false)) return;
    drawTrackTitle(name, trackStart, coloredStripTrackWidth(dataset), {
      fillColor: heatmapConfigValue(titleConfig, "name_color", "#000000"),
      fontSize: Math.max(1, heatmapConfigNumber(titleConfig, "name_font_size", 10)),
      rotation: heatmapConfigNumber(titleConfig, "name_rotation", 0),
      offset: labelOffsetFromConfig(titleConfig, "name")
    });
  }

  function drawColoredStripDataset(dataset, trackStart) {
    if (isUnrooted) return;
    drawColoredStripTitle(dataset, trackStart);
    const entries = coloredStripEntries(dataset);
    const leafOrder = new Map(leaves.map((leaf, index) => [leaf.id, index]));
    entries.forEach(({ row, leaves: targetLeaves }) => {
      const rowConfig = coloredStripRowConfig(dataset, row);
      const stripConfig = rowConfig.strip || {};
      const style = coloredStripStyle(rowConfig.general || {}, stripConfig);
      const startPosition = coloredStripStartPosition(rowConfig.general || {});
      const width = coloredStripConfigTrackWidth(rowConfig);
      const borderWidth = Math.max(0, heatmapConfigNumber(stripConfig, "box_border_width", 1));
      const borderColor = heatmapConfigValue(stripConfig, "box_border_color", "#000000");
      const lineWidth = Math.max(1, heatmapConfigNumber(stripConfig, "line_width", 2));
      const visibleTargets = targetLeaves
        .filter((leaf) => !leaf.collapsed && positions.has(leaf.id))
        .sort((a, b) => (leafOrder.get(a.id) ?? 0) - (leafOrder.get(b.id) ?? 0));
      if (!visibleTargets.length) return;
      const stripColor = row.color || dataset.color || datasetTypeColor("COLORED_STRIP");
      if (isRectangular) {
        const innerX = rectDatasetStartX + trackStart;
        const outerX = innerX + width;
        const x = (innerX + outerX) / 2;
        const ys = visibleTargets.map((leaf) => rectPoint(positions.get(leaf.id))[1]).filter(Number.isFinite);
        if (!ys.length) return;
        const edgePadding = startPosition === "middle" ? 0 : leafGap / 2;
        const top = arrayMin(ys) - edgePadding;
        const bottom = arrayMax(ys) + edgePadding;
        const centerY = (top + bottom) / 2;
        const labelEnds = style === "extended square bracket" && settings.showLabels
          ? [visibleTargets[0], visibleTargets.at(-1)].map((leaf) => {
              const bounds = measuredLeafTextBounds(leaf);
              return Math.min(outerX, bounds.right + bounds.backgroundPadding + 4);
            })
          : null;
        drawRectangularColoredStripShape(style, innerX, outerX, top, bottom, stripColor, lineWidth, borderWidth, borderColor, labelEnds);
        drawColoredStripLabel(dataset, row, [x, centerY], stripColor, { outerX });
        return;
      }
      const first = visibleTargets[0];
      const last = visibleTargets[visibleTargets.length - 1];
      const firstPos = positions.get(first.id);
      const lastPos = positions.get(last.id);
      if (!firstPos || !lastPos) return;
      const centerRadius = radialTrackRadiusAtOffset(trackStart, width / 2);
      const innerRadius = radialTrackRadiusAtOffset(trackStart, 0);
      const outerRadius = radialTrackRadiusAtOffset(trackStart + width, 0);
      const direction = settings.radialClockwise ? 1 : -1;
      const edgePadding = startPosition === "middle" ? 0 : direction * radialLeafAngularGap() / 2;
      const startAngle = firstPos.angle - edgePadding;
      const endAngle = lastPos.angle + edgePadding;
      const centerAngle = (startAngle + endAngle) / 2;
      const center = radialTrackPoint(centerAngle, centerRadius);
      const labelRadii = style === "extended square bracket" && settings.showLabels
        ? [first, last].map((leaf) => {
            const bounds = measuredLeafTextBounds(leaf);
            const corners = [
              [bounds.left, bounds.top], [bounds.right, bounds.top],
              [bounds.left, bounds.bottom], [bounds.right, bounds.bottom]
            ];
            const labelEndRadius = arrayMax(corners.map((point) => Math.hypot(point[0] - cx, point[1] - cy))) / radialLayoutScale;
            return Math.min(outerRadius, labelEndRadius + (bounds.backgroundPadding + 4) / radialLayoutScale);
          })
        : null;
      drawRadialColoredStripShape(style, startAngle, endAngle, innerRadius, outerRadius, stripColor, lineWidth, borderWidth, borderColor, labelRadii);
      drawColoredStripLabel(dataset, row, center, stripColor, {
        angle: centerAngle,
        centerRadius,
        outerRadius
      });
    });
  }

  return { drawColoredStripDataset };
}
