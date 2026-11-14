import {
  barColorPalette,
  barStyle,
  heatmapConfigBoolean,
  heatmapConfigNumber,
  heatmapConfigValue
} from "../../datasets/config.js";
import { barDatasetTrackWidth, barMaxWidth } from "../../datasets/tracks.js";

// Bar chart tracks in rectangular layouts.
export function createBarDrawing({
  addContent, drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawLine,
  drawRadialAnnularSector, heatmapRowForLeaf, leafGap, leafHeatmapRowMap, leaves, positions,
  rectDatasetStartX, rectHeight, rectPoint, rectTop, scope, settings
}) {
  function drawRectangularBarSegment(x, y, width, height, fillColor, borderWidth, borderColor) {
    if (width <= 0 || height <= 0) return;
    addContent(new scope.Path.Rectangle({
      from: [x, y - height / 2],
      to: [x + width, y + height / 2],
      fillColor,
      strokeColor: borderWidth > 0 ? borderColor : null,
      strokeWidth: borderWidth
    }));
  }

  function drawRadialBarSegment(angle, innerRadius, width, angleHalfWidth, fillColor) {
    if (width <= 0 || angleHalfWidth <= 0) return;
    const direction = settings.radialClockwise ? 1 : -1;
    drawRadialAnnularSector(
      angle - direction * angleHalfWidth,
      angle + direction * angleHalfWidth,
      innerRadius,
      innerRadius + width,
      fillColor
    );
  }

  function drawRectangularBarDataset(dataset, trackStart, stats) {
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const style = barStyle(dataset);
    const palette = barColorPalette(dataset.config?.bar || {});
    const barConfig = dataset.config?.bar || {};
    const borderWidth = Math.max(0, heatmapConfigNumber(barConfig, "border_width", 0));
    const borderColor = heatmapConfigValue(barConfig, "border_color", "#000000");
    const heightFactor = Math.max(0.05, heatmapConfigNumber(barConfig, "height_factor", 1));
    const trackWidth = barMaxWidth(dataset, settings.ringGap);
    const facetGap = Math.max(4, settings.ringGap * 0.28);
    const fullHeight = Math.max(2, Math.min(leafGap * heightFactor, leafGap - 1));
    const showAxis = heatmapConfigBoolean(barConfig, "show_y_axis", true);
    const trackSpan = barDatasetTrackWidth(dataset, settings.ringGap);
    drawHeatmapBackground(dataset, trackStart, trackSpan);
    if (showAxis) drawLine([rectDatasetStartX + trackStart, rectTop], [rectDatasetStartX + trackStart, rectTop + rectHeight], {
      strokeColor: borderColor,
      strokeWidth: Math.max(0.6, borderWidth || 0.8),
      opacity: 0.42,
      strokeCap: "square"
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
      const [, y] = rectPoint(pos);
      if (style === "grouped") {
        const slotHeight = fullHeight / Math.max(columns.length, 1);
        columns.forEach((column, columnIndex) => {
          const raw = row.values?.[column];
          if (!Number.isFinite(raw)) return;
          const width = (Math.max(0, raw) / Math.max(stats.byColumn?.[column]?.max || stats.max, 1)) * trackWidth;
          const centerY = y - fullHeight / 2 + slotHeight * (columnIndex + 0.5);
          const color = palette[columnIndex % palette.length];
          const startX = rectDatasetStartX + trackStart;
          const endX = startX + width;
          drawRectangularBarSegment(startX, centerY, width, Math.max(1, slotHeight - 1), color, borderWidth, borderColor);
          drawBarValueLabel(dataset, raw, [(startX + endX) / 2, centerY], color, { startX, endX, centerY });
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
          const startX = rectDatasetStartX + offset;
          const endX = startX + width;
          drawRectangularBarSegment(startX, y, width, fullHeight, color, borderWidth, borderColor);
          drawBarValueLabel(dataset, raw, [(startX + endX) / 2, y], color, { startX, endX, centerY: y });
        });
        return;
      }
      const values = columns.map((column) => Math.max(0, Number(row.values?.[column]) || 0));
      const total = values.reduce((sum, value) => sum + value, 0);
      const denominator = style === "percent-stacked" ? Math.max(total, 1) : Math.max(stats.maxSum, 1);
      let x = rectDatasetStartX + trackStart;
      values.forEach((value, columnIndex) => {
        if (!value) return;
        const width = (value / denominator) * trackWidth;
        const color = palette[columnIndex % palette.length];
        const startX = x;
        const endX = x + width;
        drawRectangularBarSegment(startX, y, width, fullHeight, color, borderWidth, borderColor);
        drawBarValueLabel(dataset, value, [(startX + endX) / 2, y], color, { startX, endX, centerY: y });
        x += width;
      });
    });
  }

  return { drawRadialBarSegment, drawRectangularBarDataset };
}
