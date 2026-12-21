import {
  barColorPalette,
  barStyle,
  heatmapConfigBoolean,
  heatmapConfigNumber,
  heatmapConfigValue
} from "../../datasets/config.js";
import { barDatasetTrackWidth, barMaxHeight } from "../../datasets/tracks.js";
import { barAxisFontSize, barAxisPanels, barAxisPosition, barAxisTicks, barScaleMax } from "../../datasets/barAxis.js";
import { arrayMax, arrayMin } from "../../utils/numbers.js";

// The value axis (black, with short ticks) and the grid lines at its ticks (gray), in both layouts.
export const BAR_AXIS_COLOR = "#000000";
export const BAR_GRID_COLOR = "#c8c8c8";
export const BAR_AXIS_WIDTH = 0.8;
export const BAR_GRID_WIDTH = 0.6;
export const BAR_TICK_LENGTH = 4;
// Space kept between the axis numbers and the ends of their chart, so that those of charts next to
// each other stay apart.
export const BAR_AXIS_LABEL_INSET = 2;
// Gap between the rows of the tips and the axis line, in the rectangular layout.
export const BAR_AXIS_GAP = 4;

/** How far the rectangular layout's axis reaches from the rows of the tips: gap, ticks and numbers. */
export function rectangularBarAxisExtent(fontSize) {
  return BAR_AXIS_GAP + BAR_TICK_LENGTH + 2 + fontSize;
}

// Bar chart tracks in rectangular layouts.
export function createBarDrawing({
  addContent, drawBarColumnLabel, drawBarValueLabel, drawHeatmapBackground, drawLine,
  drawRadialAnnularSector, drawText, heatmapRowForLeaf, leafGap, leafHeatmapRowMap, leaves, positions,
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

  // The top and bottom of the rows of the shown tips.
  function rectangularBarRowsExtent() {
    const ys = leaves
      .filter((leaf) => !leaf.collapsed && positions.has(leaf.id))
      .map((leaf) => rectPoint(positions.get(leaf.id))[1])
      .filter(Number.isFinite);
    if (!ys.length) return null;
    return { top: arrayMin(ys) - leafGap / 2, bottom: arrayMax(ys) + leafGap / 2 };
  }

  // baselineStart: the track offset where the baseline is drawn, whose zero line it replaces.
  function drawRectangularBarGrid(panels, trackWidth, fontSize, extent, baselineStart) {
    panels.forEach((panel) => {
      rectangularPanelTicks(panel, trackWidth, fontSize).forEach((tick) => {
        if (tick.fraction === 0 && panel.start === baselineStart) return;
        const x = rectDatasetStartX + panel.start + tick.fraction * trackWidth;
        drawLine([x, extent.top], [x, extent.bottom], {
          strokeColor: BAR_GRID_COLOR, strokeWidth: BAR_GRID_WIDTH, opacity: 1, strokeCap: "butt"
        });
      });
    });
  }

  // Below the last tip (or above the first, `position` "top"): a line along the bars from 0 to the
  // full scale, ticks pointing away from the tips and their values beyond them, kept within the
  // chart's width (faceted charts are close together).
  function drawRectangularBarAxis(panels, trackWidth, fontSize, extent, position) {
    const top = position === "top";
    const outward = top ? -1 : 1;
    const y = top ? extent.top - BAR_AXIS_GAP : extent.bottom + BAR_AXIS_GAP;
    // Baseline of the numbers: under the ticks, or above them with room for the descenders.
    const textY = top ? y - BAR_TICK_LENGTH - 2 - fontSize * 0.25 : y + BAR_TICK_LENGTH + 2 + fontSize * 0.8;
    const lineOptions = { strokeColor: BAR_AXIS_COLOR, strokeWidth: BAR_AXIS_WIDTH, opacity: 1, strokeCap: "square" };
    panels.forEach((panel) => {
      const startX = rectDatasetStartX + panel.start;
      drawLine([startX, y], [startX + trackWidth, y], lineOptions);
      rectangularPanelTicks(panel, trackWidth, fontSize).forEach((tick) => {
        const x = startX + tick.fraction * trackWidth;
        drawLine([x, y], [x, y + outward * BAR_TICK_LENGTH], lineOptions);
        const text = drawText(tick.label, [x, textY], {
          fillColor: BAR_AXIS_COLOR,
          fontSize,
          fontFamily: settings.labelFont,
          justification: "center"
        });
        const { left, right } = text.bounds;
        const low = startX + BAR_AXIS_LABEL_INSET;
        const high = startX + trackWidth - BAR_AXIS_LABEL_INSET;
        const shift = left < low ? low - left : right > high ? high - right : 0;
        if (shift) text.translate([shift, 0]);
      });
    });
  }

  function rectangularPanelTicks(panel, trackWidth, fontSize) {
    return barAxisTicks(panel.max, trackWidth, {
      percent: panel.percent,
      labelSpan: (label) => label.length * fontSize * 0.6
    });
  }

  function drawRectangularBarDataset(dataset, trackStart, stats) {
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const style = barStyle(dataset);
    const palette = barColorPalette(dataset.config?.bar || {});
    const barConfig = dataset.config?.bar || {};
    const borderWidth = Math.max(0, heatmapConfigNumber(barConfig, "border_width", 0));
    const borderColor = heatmapConfigValue(barConfig, "border_color", "#000000");
    const widthFactor = Math.max(0.05, heatmapConfigNumber(barConfig, "width_factor", 1));
    const trackWidth = barMaxHeight(dataset, settings.ringGap);
    const facetGap = Math.max(4, settings.ringGap * 0.28);
    const fullHeight = Math.max(2, Math.min(leafGap * widthFactor, leafGap - 1));
    const showBaseline = heatmapConfigBoolean(barConfig, "show_baseline", true);
    const showAxis = heatmapConfigBoolean(barConfig, "show_y_axis", false);
    const showGrid = heatmapConfigBoolean(barConfig, "show_grid", false);
    const trackSpan = barDatasetTrackWidth(dataset, settings.ringGap);
    const panels = barAxisPanels(dataset, stats, trackStart, trackWidth, facetGap);
    const axisFontSize = barAxisFontSize(dataset);
    const rowsExtent = showAxis || showGrid ? rectangularBarRowsExtent() : null;
    const axisPosition = barAxisPosition(dataset);
    // A title above a top axis keeps clear of its numbers.
    const titlePlacement = showAxis && rowsExtent && axisPosition === "top"
      ? { clearance: Math.max(0, rectTop - 8 - (rowsExtent.top - rectangularBarAxisExtent(axisFontSize) - 4)) }
      : {};
    drawHeatmapBackground(dataset, trackStart, trackSpan);
    if (showGrid && rowsExtent) drawRectangularBarGrid(panels, trackWidth, axisFontSize, rowsExtent, showBaseline ? trackStart : null);
    if (showBaseline) drawLine([rectDatasetStartX + trackStart, rectTop], [rectDatasetStartX + trackStart, rectTop + rectHeight], {
      strokeColor: borderColor,
      strokeWidth: Math.max(0.6, borderWidth || 0.8),
      opacity: 0.42,
      strokeCap: "square"
    });
    columns.forEach((column, columnIndex) => {
      if (style === "faceted") drawBarColumnLabel(dataset, column, trackStart + columnIndex * (trackWidth + facetGap), trackWidth, 0, titlePlacement);
    });
    if (style !== "faceted") drawBarColumnLabel(dataset, dataset.name || columns.join(" / "), trackStart, trackWidth, 0, titlePlacement);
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
          const width = (Math.max(0, raw) / barScaleMax(style, stats, column)) * trackWidth;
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
          const width = (Math.max(0, raw) / barScaleMax(style, stats, column)) * trackWidth;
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
      const denominator = style === "percent-stacked" ? Math.max(total, 1) : barScaleMax(style, stats);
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
    if (showAxis && rowsExtent) drawRectangularBarAxis(panels, trackWidth, axisFontSize, rowsExtent, axisPosition);
  }

  return { drawRadialBarSegment, drawRectangularBarDataset };
}
