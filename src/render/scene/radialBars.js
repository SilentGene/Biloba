import {
  barColorPalette,
  barStyle,
  heatmapConfigBoolean,
  heatmapConfigNumber,
  heatmapConfigValue
} from "../../datasets/config.js";
import { barDatasetTrackWidth, barMaxWidth, barValueStats } from "../../datasets/tracks.js";

// Bar chart tracks in circular layouts, and choosing the bar layout.
export function createRadialBarDrawing({
  drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawRadialBarSegment, drawRadialRing,
  drawRectangularBarDataset, heatmapRowForLeaf, isRectangular, isUnrooted, leafHeatmapRowMap, leaves,
  positions, radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset, settings
}) {
  function drawRadialBarDataset(dataset, trackStart, stats) {
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const style = barStyle(dataset);
    const palette = barColorPalette(dataset.config?.bar || {});
    const barConfig = dataset.config?.bar || {};
    const heightFactor = Math.max(0.05, heatmapConfigNumber(barConfig, "height_factor", 1));
    const trackWidth = barMaxWidth(dataset, settings.ringGap);
    const facetGap = Math.max(4, settings.ringGap * 0.28);
    const showAxis = heatmapConfigBoolean(barConfig, "show_y_axis", true);
    const fullHalfAngleFactor = Math.min(0.48, Math.max(0.04, heightFactor * 0.42));
    const trackSpan = barDatasetTrackWidth(dataset, settings.ringGap);
    drawHeatmapBackground(dataset, trackStart, trackSpan);
    if (showAxis) drawRadialRing(radialTrackRadiusAtOffset(trackStart, 0), {
      strokeColor: heatmapConfigValue(barConfig, "border_color", "#000000"),
      strokeWidth: Math.max(0.6, heatmapConfigNumber(barConfig, "border_width", 0) || 0.8),
      opacity: 0.32
    });
    columns.forEach((column, columnIndex) => {
      if (style === "faceted") drawBarColumnLabel(dataset, column, trackStart + columnIndex * (trackWidth + facetGap), trackWidth);
    });
    if (style !== "faceted") drawBarColumnLabel(dataset, dataset.name || columns.join(" / "), trackStart, trackWidth);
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
          const width = (Math.max(0, raw) / Math.max(stats.byColumn?.[column]?.max || stats.max, 1)) * trackWidth;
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
          const width = (Math.max(0, raw) / Math.max(stats.byColumn?.[column]?.max || stats.max, 1)) * trackWidth;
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
      const denominator = style === "percent-stacked" ? Math.max(total, 1) : Math.max(stats.maxSum, 1);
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
