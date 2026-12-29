import {
  heatmapCellBodyWidth,
  heatmapCellColor,
  heatmapCellTrackWidth,
  heatmapDatasetTrackWidth,
  heatmapDisplayValue,
  heatmapRowSpacing,
  trackNameLift
} from "../../datasets/tracks.js";
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";
import { arrayMax, arrayMin } from "../../utils/numbers.js";
import { labelOffsetFromConfig } from "./labelOffset.js";

// A whole heatmap dataset track.
export function createHeatmapDrawing({
  addContent, drawAlignedHeatmapColumnName, drawRadialAnnularSector, drawRadialHeatmapCell,
  drawRadialHeatmapColumnName, drawRectangularHeatmapCell, heatmapRowForLeaf, isRectangular,
  isUnrooted, leafGap, leafHeatmapRowMap, leaves, positions, radialDirection,
  radialHeatmapBoundaryAngle, radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset,
  rectDatasetStartX, radialLeafStartRadius, rectLeafStartX, rectPoint, rowsBottom, rowsTop, scope, settings
}) {
  function drawHeatmapBackground(dataset, trackStart, trackWidth) {
    const backgroundColor = String(heatmapConfigValue(dataset.config?.general || {}, "background_color", "") || "").trim();
    if (!backgroundColor) return;
    const visibleLeaves = leaves.filter((leaf) => !leaf.collapsed && positions.has(leaf.id));
    if (!visibleLeaves.length) return;
    if (isRectangular) {
      const ys = visibleLeaves
        .map((leaf) => rectPoint(positions.get(leaf.id))[1])
        .filter(Number.isFinite);
      if (!ys.length) return;
      addContent(new scope.Path.Rectangle({
        from: [rectDatasetStartX + trackStart - 1, arrayMin(ys) - leafGap / 2 - 1],
        to: [rectDatasetStartX + trackStart + trackWidth + 1, arrayMax(ys) + leafGap / 2 + 1],
        fillColor: backgroundColor,
        strokeColor: null
      }));
      return;
    }
    const direction = settings.radialClockwise ? 1 : -1;
    const gap = radialLeafAngularGap();
    const firstAngle = positions.get(visibleLeaves[0].id).angle;
    const lastAngle = positions.get(visibleLeaves[visibleLeaves.length - 1].id).angle;
    const startAngle = firstAngle - direction * gap / 2;
    const endAngle = lastAngle + direction * gap / 2;
    const innerRadius = Math.max(0, radialTrackRadiusAtOffset(trackStart, -1));
    const outerRadius = radialTrackRadiusAtOffset(trackStart + trackWidth, 1);
    drawRadialAnnularSector(startAngle, endAngle, innerRadius, outerRadius, backgroundColor);
  }

  function drawHeatmapColumnLabel(dataset, column, trackOffset, trackWidth) {
    const colnameConfig = dataset.config?.colname || {};
    if (!heatmapConfigBoolean(colnameConfig, "show_colname", true)) return;
    const fontSize = Math.max(1, heatmapConfigNumber(colnameConfig, "colname_size", 10));
    const offset = labelOffsetFromConfig(colnameConfig, "colname");
    const rotation = heatmapConfigNumber(colnameConfig, "colname_rotation", 0);
    const position = String(heatmapConfigValue(colnameConfig, "colname_position", "top")).toLowerCase() === "bottom" ? "bottom" : "top";
    const fillColor = heatmapConfigValue(colnameConfig, "colname_color", "#000000");
    const distance = heatmapConfigNumber(colnameConfig, "colname_distance", 8);
    const centerOffset = trackOffset + trackWidth / 2;
    if (isRectangular) {
      const x = rectDatasetStartX + centerOffset;
      const boundaryY = position === "bottom"
        ? rowsBottom + distance + trackNameLift(leafGap, settings)
        : rowsTop - distance - trackNameLift(leafGap, settings);
      drawAlignedHeatmapColumnName(column, x, boundaryY, position, {
        fillColor,
        fontSize,
        offset,
        rotation
      });
      return;
    }
    const radius = radialTrackRadiusAtOffset(centerOffset, 0);
    drawRadialHeatmapColumnName(column, radius, radialHeatmapBoundaryAngle(position), position, {
      distance,
      fillColor,
      fontSize,
      offset,
      rotation
    });
  }

  // `attached`: each row starts right behind its own tip label, so there is
  // no common edge for a background or column names.
  function drawHeatmapDataset(dataset, trackStart, attached = false) {
    if (isUnrooted) return;
    const columns = dataset.columns?.length ? dataset.columns : ["value"];
    const rowMap = leafHeatmapRowMap(dataset);
    const trackWidth = heatmapCellTrackWidth(dataset, settings.ringGap, leafGap);
    const bodyWidth = heatmapCellBodyWidth(dataset, leafGap);
    if (!attached) drawHeatmapBackground(dataset, trackStart, heatmapDatasetTrackWidth(dataset, settings.ringGap, leafGap));
    columns.forEach((column, columnIndex) => {
      const trackOffset = trackStart + columnIndex * trackWidth;
      const centerOffset = trackOffset + bodyWidth / 2;
      if (!attached) drawHeatmapColumnLabel(dataset, column, trackOffset, bodyWidth);
      leaves.forEach((leaf) => {
        if (leaf.collapsed) return;
        const row = heatmapRowForLeaf(leaf, rowMap);
        if (!row) return;
        const rawValue = row?.values?.[column];
        const value = heatmapDisplayValue(rawValue, dataset);
        const fillColor = heatmapCellColor(rawValue, dataset, column);
        const pos = positions.get(leaf.id);
        if (!pos) return;
        if (isRectangular) {
          const [, y] = rectPoint(pos);
          const x = (attached ? rectLeafStartX(leaf) : rectDatasetStartX) + centerOffset;
          drawRectangularHeatmapCell(x, y, fillColor, value, dataset);
          return;
        }
        const cellConfig = dataset.config?.cell || {};
        const rowSpacing = heatmapRowSpacing(cellConfig);
        // An attached row starts right behind its own tip label.
        const shift = attached ? radialLeafStartRadius(leaf) - radialTrackRadiusAtOffset(0, 0) : 0;
        const radius = radialTrackRadiusAtOffset(trackOffset, bodyWidth / 2) + shift;
        const halfAngle = Math.max(0.0001, (radialLeafAngularGap() - rowSpacing / Math.max(radius, 1)) / 2);
        const innerRadius = radialTrackRadiusAtOffset(trackOffset, 0) + shift;
        const outerRadius = radialTrackRadiusAtOffset(trackOffset + bodyWidth, 0) + shift;
        const center = radialTrackPoint(pos.angle, radius);
        drawRadialHeatmapCell(center, radialDirection(center), fillColor, value, dataset, {
          trackRadius: radius,
          angle: pos.angle,
          halfAngle,
          innerRadius,
          outerRadius
        });
      });
    });
  }

  return { drawHeatmapBackground, drawHeatmapDataset };
}
