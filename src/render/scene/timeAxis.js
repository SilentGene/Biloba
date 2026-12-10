import { rememberLineBounds } from "./itemBounds.js";
import { readableTextColor } from "../../datasets/tracks.js";

// Draws the time axis and its grid (geometry from model/timeAxis.js): the grid behind everything
// else, the axis over the tree like the tip labels.
export function createTimeAxisDrawing({ addContent, drawLine, drawText, markDataset, pointAt, scope, settings }) {
  const gridOptions = (major) => ({
    strokeColor: settings.timeGridColor,
    strokeWidth: major ? settings.timeGridWidth : settings.timeGridWidth * 0.6,
    strokeCap: "butt",
    opacity: major ? 1 : 0.7,
    ...(settings.timeGridStyle === "dashed" ? { dashArray: [4, 3] } : {})
  });

  function bandColor() {
    const color = new scope.Color(settings.timeGridColor);
    color.alpha = 0.28;
    return color;
  }

  // Arc points at a layout radius from one angle to the other, every 2 degrees at most.
  function arcPoints(radius, from, to) {
    const steps = Math.max(8, Math.ceil(Math.abs(to - from) / (Math.PI / 90)));
    return Array.from({ length: steps + 1 }, (_, index) => pointAt(radius, from + ((to - from) * index) / steps));
  }

  function addPath(points, closed, style) {
    const path = new scope.Path({ segments: points, insert: false });
    path.closed = closed;
    Object.assign(path, style);
    return addContent(path);
  }

  // Alternate shaded bands between major ticks, from the first band past the youngest tip.
  function majorPairs(geometry, key) {
    const values = geometry.ticks.filter((tick) => tick.major).map(key).sort((a, b) => a - b);
    const pairs = [];
    for (let index = 0; index + 1 < values.length; index += 2) pairs.push([values[index], values[index + 1]]);
    return pairs;
  }

  function drawTimeGrid(geometry) {
    if (!geometry || !settings.showTimeGrid) return;
    if (geometry.kind === "rectangular") {
      if (settings.timeGridStyle === "bands") {
        majorPairs(geometry, (tick) => tick.x).forEach(([left, right]) => {
          addPath([[left, geometry.gridTop], [right, geometry.gridTop], [right, geometry.gridBottom], [left, geometry.gridBottom]], true, { fillColor: bandColor() });
        });
      }
      geometry.ticks.forEach((tick) => {
        if (!tick.major && !settings.timeGridMinor) return;
        drawLine([tick.x, geometry.gridTop], [tick.x, geometry.gridBottom], gridOptions(tick.major));
      });
      return;
    }
    const { startAngle, endAngle } = geometry;
    const full = endAngle - startAngle >= Math.PI * 2 - 1e-6;
    if (settings.timeGridStyle === "bands") {
      const radii = geometry.rings.filter((ring) => ring.major).map((ring) => ring.radius).sort((a, b) => a - b);
      for (let index = 0; index + 1 < radii.length; index += 2) {
        const outer = arcPoints(radii[index + 1], startAngle, endAngle);
        const inner = arcPoints(radii[index], startAngle, endAngle).reverse();
        addPath([...outer, ...inner], true, { fillColor: bandColor() });
      }
    }
    geometry.rings.forEach((ring) => {
      if ((!ring.major && !settings.timeGridMinor) || ring.radius <= 0) return;
      addPath(arcPoints(ring.radius, startAngle, endAngle), full, { ...gridOptions(ring.major), fillColor: null });
    });
  }

  function drawTimeAxis(geometry) {
    if (!geometry) return;
    const color = settings.timeAxisColor;
    const width = settings.timeAxisLineWidth;
    const fontSize = settings.timeAxisFontSize;
    const lineOptions = { strokeColor: color, strokeWidth: width, strokeCap: "butt", opacity: 1 };
    const textOptions = { fillColor: color, fontSize, fontFamily: settings.labelFont };
    if (geometry.kind === "rectangular") {
      const { axisY, direction } = geometry;
      drawLine([geometry.startX, axisY], [geometry.endX, axisY], lineOptions);
      geometry.ticks.forEach((tick) => {
        const length = tick.major ? 6 : 3;
        drawLine([tick.x, axisY], [tick.x, axisY + direction * length], lineOptions);
        if (tick.label) drawText(tick.label, [tick.x, geometry.labelY], { ...textOptions, justification: "center" });
      });
      if (geometry.title && geometry.titleY !== null) {
        drawText(geometry.title, [(geometry.startX + geometry.endX) / 2, geometry.titleY], { ...textOptions, justification: "center" });
      }
      return;
    }
    const line = drawLine(geometry.axisFrom, geometry.axisTo, lineOptions);
    rememberLineBounds(line, geometry.axisFrom, geometry.axisTo, width);
    geometry.ticks.forEach((tick) => {
      drawLine(tick.point, tick.tickEnd, lineOptions);
      if (tick.label) drawText(tick.label, tick.labelPoint, { ...textOptions, justification: tick.justification });
    });
    if (geometry.title && geometry.titlePoint) drawText(geometry.title, geometry.titlePoint, { ...textOptions, justification: "center" });
  }

  // Timescale bands (model/timeAxis.js TimescaleBand): the interval's name when it fits, else its
  // short label, else no text. Bands behind the tree are kept light so the tree stays readable.
  function drawTimescaleBands(geometry, behind) {
    (geometry?.bands || []).forEach((band) => {
      if (band.behind !== behind) return;
      // Strips beside the axis are recorded as their dataset's, so a click on one opens the
      // dataset's settings. Bands behind the tree are not: they fill the whole canvas.
      if (markDataset && !behind) markDataset({ id: band.datasetId }, () => drawTimescaleBand(band, behind));
      else drawTimescaleBand(band, behind);
    });
  }

  function drawTimescaleBand(band, behind) {
    const { settings: bandSettings } = band;
    const fill = new scope.Color(band.color);
    fill.alpha = bandSettings.opacity;
    const style = { fillColor: fill };
    if (bandSettings.borderWidth > 0 && !behind) {
      style.strokeColor = bandSettings.borderColor;
      style.strokeWidth = bandSettings.borderWidth;
    }
    addPath(band.points, true, style);
    if (!bandSettings.showLabels) return;
    const fontSize = bandSettings.fontSize;
    if (fontSize > band.thickness + 1) return;
    const fits = (text) => text && String(text).length * fontSize * 0.6 <= band.length - 4;
    const text = fits(band.label) ? band.label : fits(band.shortLabel) ? band.shortLabel : "";
    if (!text) return;
    const color = bandSettings.labelColor === "auto" ? readableTextColor(band.color) : bandSettings.labelColor;
    const [x, y] = band.labelPoint;
    // The baseline a little below the centre line, turned with the text.
    const radians = (band.rotation * Math.PI) / 180;
    const down = fontSize * 0.35;
    const point = [x - Math.sin(radians) * down, y + Math.cos(radians) * down];
    drawText(String(text), point, {
      fillColor: color,
      fontSize,
      fontFamily: settings.labelFont,
      justification: "center",
      rotation: band.rotation,
      rotationCenter: new scope.Point(point)
    });
  }

  return { drawTimeAxis, drawTimeGrid, drawTimescaleBands };
}
