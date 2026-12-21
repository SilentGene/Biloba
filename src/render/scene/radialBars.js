import {
  barColorPalette,
  barStyle,
  heatmapConfigBoolean,
  heatmapConfigNumber,
  heatmapConfigValue
} from "../../datasets/config.js";
import { barDatasetTrackWidth, barMaxHeight, barValueStats } from "../../datasets/tracks.js";
import { barAxisFontSize, barAxisPanels, barAxisPosition, barAxisTicks, barScaleMax } from "../../datasets/barAxis.js";
import {
  BAR_AXIS_COLOR,
  BAR_AXIS_LABEL_INSET,
  BAR_AXIS_WIDTH,
  BAR_GRID_COLOR,
  BAR_GRID_WIDTH,
  BAR_TICK_LENGTH
} from "./bars.js";

// Bar chart tracks in circular layouts, and choosing the bar layout.
export function createRadialBarDrawing({
  drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawLine, drawRadialBarSegment,
  drawRadialStrokeArc, drawRectangularBarDataset, drawText, heatmapRowForLeaf, isRectangular, isUnrooted,
  leafHeatmapRowMap, leaves, positions, radialHeatmapBoundaryAngle, radialLeafAngularGap, radialTrackPoint,
  radialTrackRadiusAtOffset, settings
}) {
  // The angles where the shown tips' sectors begin and end (the chart's edges).
  function radialBarAngles() {
    const shown = leaves.some((leaf) => !leaf.collapsed && Number.isFinite(positions.get(leaf.id)?.angle));
    if (!shown) return null;
    return { start: radialHeatmapBoundaryAngle("top"), end: radialHeatmapBoundaryAngle("bottom") };
  }

  // The axis runs outwards along a radius and its numbers are written along it, so each needs
  // its own width between two ticks.
  function radialPanelTicks(panel, trackWidth, fontSize, angle) {
    const base = radialTrackRadiusAtOffset(panel.start, 0);
    const [x0, y0] = radialTrackPoint(angle, base);
    const [x1, y1] = radialTrackPoint(angle, base + trackWidth);
    return barAxisTicks(panel.max, Math.hypot(x1 - x0, y1 - y0), {
      percent: panel.percent,
      labelSpan: (label) => label.length * fontSize * 0.6
    });
  }

  // Grid lines are arcs (whole rings when the tips go all around) at the axis ticks; none at
  // baselineStart, the track offset where the baseline is drawn. tickAngle: where the axis is.
  function drawRadialBarGrid(panels, trackWidth, fontSize, angles, baselineStart, tickAngle = angles.end) {
    panels.forEach((panel) => {
      const base = radialTrackRadiusAtOffset(panel.start, 0);
      radialPanelTicks(panel, trackWidth, fontSize, tickAngle).forEach((tick) => {
        if (tick.fraction === 0 && panel.start === baselineStart) return;
        drawRadialStrokeArc(angles.start, angles.end, base + tick.fraction * trackWidth, {
          strokeColor: BAR_GRID_COLOR, strokeWidth: BAR_GRID_WIDTH, strokeCap: "butt"
        });
      });
    });
  }

  // Past the last tip, or past the first (`position` "top"; the chart's title is on the other side
  // of the gap): a line out along the radius, ticks pointing away from the tips and the values
  // beside them, written along the radius, never upside down and kept within the chart's radii
  // (faceted charts are close together).
  function drawRadialBarAxis(panels, trackWidth, fontSize, angle, position) {
    const direction = (settings.radialClockwise ? 1 : -1) * (position === "top" ? -1 : 1);
    const lineOptions = { strokeColor: BAR_AXIS_COLOR, strokeWidth: BAR_AXIS_WIDTH, opacity: 1, strokeCap: "square" };
    panels.forEach((panel) => {
      const base = radialTrackRadiusAtOffset(panel.start, 0);
      drawLine(radialTrackPoint(angle, base), radialTrackPoint(angle, base + trackWidth), lineOptions);
      radialPanelTicks(panel, trackWidth, fontSize, angle).forEach((tick) => {
        const radius = base + tick.fraction * trackWidth;
        const point = radialTrackPoint(angle, radius);
        // On screen: one unit of radius further out, and the unit step round the circle.
        const outward = radialTrackPoint(angle, radius + 1);
        const radial = [outward[0] - point[0], outward[1] - point[1]];
        const pixelsPerUnit = Math.hypot(radial[0], radial[1]) || 1;
        const ahead = radialTrackPoint(angle + direction * 0.001, Math.max(radius, 1));
        const length = Math.hypot(ahead[0] - point[0], ahead[1] - point[1]) || 1;
        const tangent = [(ahead[0] - point[0]) / length, (ahead[1] - point[1]) / length];
        drawLine(point, [point[0] + tangent[0] * BAR_TICK_LENGTH, point[1] + tangent[1] * BAR_TICK_LENGTH], lineOptions);
        const text = drawText(tick.label, [0, 0], {
          fillColor: BAR_AXIS_COLOR,
          fontSize,
          fontFamily: settings.labelFont,
          justification: "center"
        });
        const center = text.bounds.center;
        const distance = BAR_TICK_LENGTH + 1 + text.bounds.height / 2;
        const halfWidth = (text.bounds.width / 2 + BAR_AXIS_LABEL_INSET) / pixelsPerUnit;
        const radialShift = Math.min(Math.max(radius, base + halfWidth), base + trackWidth - halfWidth) - radius;
        let rotation = (Math.atan2(radial[1], radial[0]) * 180) / Math.PI;
        const normalized = ((rotation % 360) + 360) % 360;
        if (normalized > 90 && normalized < 270) rotation += 180;
        text.rotate(rotation, center);
        text.translate([
          point[0] + tangent[0] * distance + radial[0] * radialShift - center.x,
          point[1] + tangent[1] * distance + radial[1] * radialShift - center.y
        ]);
      });
    });
  }

  function drawRadialBarDataset(dataset, trackStart, stats) {
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const style = barStyle(dataset);
    const palette = barColorPalette(dataset.config?.bar || {});
    const barConfig = dataset.config?.bar || {};
    const widthFactor = Math.max(0.05, heatmapConfigNumber(barConfig, "width_factor", 1));
    const trackWidth = barMaxHeight(dataset, settings.ringGap);
    const facetGap = Math.max(4, settings.ringGap * 0.28);
    const showBaseline = heatmapConfigBoolean(barConfig, "show_baseline", true);
    const showAxis = heatmapConfigBoolean(barConfig, "show_y_axis", false);
    const showGrid = heatmapConfigBoolean(barConfig, "show_grid", false);
    const fullHalfAngleFactor = Math.min(0.48, Math.max(0.04, widthFactor * 0.42));
    const trackSpan = barDatasetTrackWidth(dataset, settings.ringGap);
    const panels = barAxisPanels(dataset, stats, trackStart, trackWidth, facetGap);
    const axisFontSize = barAxisFontSize(dataset);
    const angles = showAxis || showGrid || showBaseline ? radialBarAngles() : null;
    const axisPosition = barAxisPosition(dataset);
    const axisAngle = angles && (axisPosition === "top" ? angles.start : angles.end);
    // The title goes to the side of the gap the axis leaves free.
    const titlePlacement = showAxis && axisPosition === "top" ? { radialSide: "bottom" } : {};
    drawHeatmapBackground(dataset, trackStart, trackSpan);
    if (showGrid && angles) drawRadialBarGrid(panels, trackWidth, axisFontSize, angles, showBaseline ? trackStart : null, axisAngle);
    // Only under the bars: an arc over the tips, not across the circle's opening.
    if (showBaseline && angles) {
      drawRadialStrokeArc(angles.start, angles.end, radialTrackRadiusAtOffset(trackStart, 0), {
        strokeColor: heatmapConfigValue(barConfig, "border_color", "#000000"),
        strokeWidth: Math.max(0.6, heatmapConfigNumber(barConfig, "border_width", 0) || 0.8),
        strokeCap: "butt"
      }).opacity = 0.32;
    }
    columns.forEach((column, columnIndex) => {
      if (style === "faceted") drawBarColumnLabel(dataset, column, trackStart + columnIndex * (trackWidth + facetGap), trackWidth, 0, titlePlacement);
    });
    if (style !== "faceted") drawBarColumnLabel(dataset, dataset.name || columns.join(" / "), trackStart, trackWidth, 0, titlePlacement);
    leaves.forEach((leaf) => {
      if (leaf.collapsed) return;
      const row = heatmapRowForLeaf(leaf, rowMap);
      const pos = positions.get(leaf.id);
      if (!row || !pos) return;
      const baseRadius = radialTrackRadiusAtOffset(trackStart, 0);
      const halfAngle = radialLeafAngularGap() * fullHalfAngleFactor;
      if (style === "grouped") {
        const slotHalfAngle = halfAngle / Math.max(columns.length, 1);
        columns.forEach((column, columnIndex) => {
          const raw = row.values?.[column];
          if (!Number.isFinite(raw)) return;
          const angle = pos.angle - halfAngle + slotHalfAngle * (columnIndex * 2 + 1);
          const width = (Math.max(0, raw) / barScaleMax(style, stats, column)) * trackWidth;
          const color = palette[columnIndex % palette.length];
          drawRadialBarSegment(angle, baseRadius, width, slotHalfAngle * 0.86, color);
          drawBarValueLabel(dataset, raw, radialTrackPoint(angle, baseRadius + width / 2), color, {
            angle,
            innerRadius: baseRadius,
            outerRadius: baseRadius + width,
            rotation: (angle * 180) / Math.PI + (settings.radialClockwise ? 90 : -90)
          });
        });
        return;
      }
      if (style === "faceted") {
        columns.forEach((column, columnIndex) => {
          const raw = row.values?.[column];
          if (!Number.isFinite(raw)) return;
          const offset = trackStart + columnIndex * (trackWidth + facetGap);
          const width = (Math.max(0, raw) / barScaleMax(style, stats, column)) * trackWidth;
          const color = palette[columnIndex % palette.length];
          const innerRadius = radialTrackRadiusAtOffset(offset, 0);
          const outerRadius = innerRadius + width;
          drawRadialBarSegment(pos.angle, innerRadius, width, halfAngle, color);
          drawBarValueLabel(dataset, raw, radialTrackPoint(pos.angle, (innerRadius + outerRadius) / 2), color, {
            angle: pos.angle,
            innerRadius,
            outerRadius,
            rotation: (pos.angle * 180) / Math.PI + (settings.radialClockwise ? 90 : -90)
          });
        });
        return;
      }
      const values = columns.map((column) => Math.max(0, Number(row.values?.[column]) || 0));
      const total = values.reduce((sum, value) => sum + value, 0);
      const denominator = style === "percent-stacked" ? Math.max(total, 1) : barScaleMax(style, stats);
      let radius = baseRadius;
      values.forEach((value, columnIndex) => {
        if (!value) return;
        const width = (value / denominator) * trackWidth;
        const color = palette[columnIndex % palette.length];
        const innerRadius = radius;
        const outerRadius = radius + width;
        drawRadialBarSegment(pos.angle, innerRadius, width, halfAngle, color);
        drawBarValueLabel(dataset, value, radialTrackPoint(pos.angle, (innerRadius + outerRadius) / 2), color, {
          angle: pos.angle,
          innerRadius,
          outerRadius,
          rotation: (pos.angle * 180) / Math.PI + (settings.radialClockwise ? 90 : -90)
        });
        radius += width;
      });
    });
    if (showAxis && angles) drawRadialBarAxis(panels, trackWidth, axisFontSize, axisAngle, axisPosition);
  }

  function drawBarDataset(dataset, trackStart) {
    if (isUnrooted) return;
    const stats = barValueStats(dataset);
    if (isRectangular) {
      drawRectangularBarDataset(dataset, trackStart, stats);
      return;
    }
    drawRadialBarDataset(dataset, trackStart, stats);
  }

  return { drawBarDataset };
}
