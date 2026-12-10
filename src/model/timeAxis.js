// The time axis and its grid: when they can be drawn, where their ticks go, and the geometry of the
// rectangular layout's axis. Pure functions, shared by the scene (render/scene/timeAxis.js) and the
// content bounds, so what is drawn and what is fitted to the window agree.
//
// Two modes. Distance: the root is 0 and values grow towards the tips, in branch length units (a
// ruler for any tree with branch lengths). Time (model/timeTree.js): values are node ages as shown,
// the youngest tip being the offset, growing towards the root (or dates, growing towards the tips).
// Either way each tick has `distance`, its distance from the root in branch length units, which
// is what the layouts place nodes by.

import { formatTimeValue } from "./timeTree.js";

/**
 * Why the time axis cannot be drawn with these settings, or null when it can.
 * @param {Record<string, any>} settings
 * @returns {"unrooted" | "slanted" | "no-branch-lengths" | null}
 */
export function timeAxisProblem(settings) {
  if (settings.layout === "unrooted") return "unrooted";
  if (settings.useBranchLengths === false) return "no-branch-lengths";
  if (settings.layout === "rectangular" && settings.rectangularLayoutStyle === "slanted") return "slanted";
  return null;
}

/** Whether the time axis is drawn (the left-top scale bar is hidden then). */
export function timeAxisShown(settings) {
  return Boolean(settings.showTimeAxis) && timeAxisProblem(settings) === null;
}

/**
 * A step of 1, 2 or 5 times a power of ten giving about `target` steps over `span`.
 * @param {number} span
 * @param {number} [target]
 */
export function niceTickStep(span, target = 6) {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / Math.max(1, target);
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

// Removes floating point noise such as 0.30000000000000004.
const clean = (value) => Number.parseFloat(value.toPrecision(12));

/**
 * Tick values from `low` to `high`: multiples of `interval` (or of a nice step), and
 * `minorCount` evenly spaced minor ticks between neighbouring major ones.
 * @param {number} low
 * @param {number} high
 * @param {{ interval?: number | null, minorCount?: number, target?: number }} [options]
 * @returns {{ major: number[], minor: number[], step: number }}
 */
export function axisTicks(low, high, { interval = null, minorCount = 0, target = 6 } = {}) {
  const from = Math.min(low, high);
  const to = Math.max(low, high);
  const span = to - from;
  let step = Number(interval) > 0 ? Number(interval) : niceTickStep(span, target);
  // Never more than a few hundred ticks, whatever interval was typed.
  if (span / step > 500) step = niceTickStep(span, 500);
  const epsilon = step * 1e-9;
  const major = [];
  for (let index = Math.ceil((from - epsilon) / step); index * step <= to + epsilon; index += 1) {
    major.push(clean(index * step));
  }
  const minor = [];
  const count = Math.max(0, Math.min(Math.round(Number(minorCount) || 0), 20));
  if (count > 0) {
    const minorStep = step / (count + 1);
    const first = Math.floor((from - epsilon) / step) * step;
    for (let base = first; base <= to + epsilon; base += step) {
      for (let index = 1; index <= count; index += 1) {
        const value = clean(base + index * minorStep);
        if (value >= from - epsilon && value <= to + epsilon) minor.push(value);
      }
    }
  }
  return { major, minor, step };
}

/**
 * @typedef {object} AxisTick
 * @property {number} value The number shown.
 * @property {number} distance Distance from the root, in branch length units.
 * @property {boolean} major
 * @property {string} label The text under a major tick ("" for minor ones).
 */

/**
 * @typedef {object} AxisScale
 * @property {boolean} timeMode
 * @property {number} fromDistance Where the axis line starts (towards the root), as a distance from the root.
 * @property {number} toDistance Where it ends (the farthest tip).
 * @property {AxisTick[]} ticks
 * @property {string} title Text written beside the axis (its title, else the time unit).
 * @property {(value: number) => number} distanceOf Distance from the root of a value on the axis.
 */

/**
 * The ticks of the axis.
 * @param {object} options
 * @param {number} options.height Distance of the farthest tip from the root, as the layout places it.
 * @param {boolean} options.timeMode Show node ages (a time tree) instead of distances from the root.
 * @param {import("./timeTree.js").TimeScale | null} [options.scale] How ages are shown (time mode).
 * @param {number} [options.extraAge] How far the axis reaches past the root, in branch length units
 *   (node bars older than the root).
 * @param {Record<string, any>} options.settings timeAxisInterval, timeAxisMinorTicks, timeAxisDecimals, timeAxisTitle, timeUnit.
 * @returns {AxisScale}
 */
export function timeAxisScale({ height, timeMode, scale = null, extraAge = 0, settings }) {
  const span = Math.max(height, 0) + Math.max(extraAge, 0);
  const toValue = (distance) => (timeMode && scale ? scale.value(height - distance) : distance);
  const toDistance = (value) => (timeMode && scale ? height - scale.age(value) : value);
  const fromDistance = height - span;
  const { major, minor } = axisTicks(toValue(fromDistance), toValue(height), {
    interval: settings.timeAxisInterval,
    minorCount: settings.timeAxisMinorTicks
  });
  const decimals = settings.timeAxisDecimals;
  const ticks = [
    ...major.map((value) => ({ value, distance: toDistance(value), major: true, label: formatTimeValue(value, decimals) })),
    ...minor.map((value) => ({ value, distance: toDistance(value), major: false, label: "" }))
  ];
  const title = String(settings.timeAxisTitle || "").trim() || (timeMode ? String(settings.timeUnit || "").trim() : "");
  return { timeMode, fromDistance, toDistance: height, ticks, title, distanceOf: toDistance };
}

/**
 * @typedef {object} TimescaleBand
 * @property {number[][]} points The band's outline on the canvas.
 * @property {string} color
 * @property {string} label The interval's name.
 * @property {string} shortLabel Shown instead when the name does not fit.
 * @property {number[]} labelPoint Centre of the label (its baseline is placed by the drawing).
 * @property {number} rotation Of the label, in degrees.
 * @property {number} length Room for the label along it, in pixels.
 * @property {number} thickness Room for the label across it, in pixels.
 * @property {boolean} behind Drawn behind the tree.
 * @property {string} datasetId The timescale dataset it belongs to.
 * @property {import("../datasets/timescale.js").TimescaleSettings} settings
 */

// A timescale's rows as distances from the root, cut to the axis; rows outside it are left out.
function clippedTimescaleRows(axis, block) {
  return block.rows.map((row) => {
    let from = axis.distanceOf(row.start);
    let to = axis.distanceOf(row.end);
    if (from > to) [from, to] = [to, from];
    from = Math.max(from, axis.fromDistance);
    to = Math.min(to, axis.toDistance);
    return to > from ? { ...row, from, to } : null;
  }).filter(Boolean);
}

// Each level's row, counted from the tree: the highest level is nearest it, level 1 farthest.
function levelSlots(rows) {
  const levels = [...new Set(rows.map((row) => row.level))].sort((a, b) => b - a);
  return new Map(levels.map((level, index) => [level, index]));
}

// Behind the tree only the finest division is drawn: the highest level, the row nearest the tree
// when the rows are stacked.
const finestLevelRows = (rows) => {
  const finest = rows.reduce((most, row) => Math.max(most, row.level), -Infinity);
  return rows.filter((row) => row.level === finest);
};

// Rotation in degrees of text written along a direction, turned so it is never upside down.
function uprightRotation(dx, dy) {
  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
  return dx < -1e-9 ? degrees + 180 : degrees;
}

/**
 * @typedef {object} RectangularAxisGeometry
 * @property {"rectangular"} kind
 * @property {number} axisY
 * @property {number} startX Axis line start (root side).
 * @property {number} endX Axis line end (tip side).
 * @property {number} direction 1 when ticks and labels go down (axis below the tree), -1 up.
 * @property {number} gridTop
 * @property {number} gridBottom
 * @property {{ x: number, major: boolean, label: string }[]} ticks
 * @property {number} labelY Baseline of the tick labels.
 * @property {number | null} titleY Baseline of the title, or null without one.
 * @property {string} title
 * @property {{ left: number, top: number, right: number, bottom: number }} box Everything the axis covers.
 * @property {TimescaleBand[]} bands Timescale bands.
 */

/**
 * Where the rectangular layout's axis goes: below (or above) the tips, with the grid running from
 * the axis across the whole tree.
 * @param {object} options
 * @param {AxisScale} options.axis
 * @param {(distance: number) => number} options.xForDistance
 * @param {number} options.topY y of the first tip.
 * @param {number} options.bottomY y of the last tip.
 * @param {number} options.leafGap
 * @param {Record<string, any>} options.settings timeAxisPosition, timeAxisFontSize.
 * @param {import("../datasets/timescale.js").TimescaleBlock[]} [options.timescales] Rows of bands
 *   below or above the tips (stacked outwards in order, the axis beyond them), or behind the tree.
 * @returns {RectangularAxisGeometry}
 */
export function rectangularAxisGeometry({ axis, xForDistance, topY, bottomY, leafGap, settings, timescales = [] }) {
  const above = settings.timeAxisPosition === "above";
  const direction = above ? -1 : 1;
  const fontSize = Math.max(1, Number(settings.timeAxisFontSize) || 10);
  const margin = Math.max(leafGap / 2, 8) + 8;

  /** @type {TimescaleBand[]} */
  const bands = [];
  const treeTop = topY - leafGap / 2;
  const treeBottom = bottomY + leafGap / 2;
  let nextBelow = treeBottom + 4;
  let nextAbove = treeTop - 4;
  let usedBelow = false;
  let usedAbove = false;
  const addBand = (row, y1, y2, block, behind) => {
    const x1 = Math.min(xForDistance(row.from), xForDistance(row.to));
    const x2 = Math.max(xForDistance(row.from), xForDistance(row.to));
    bands.push({
      points: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]],
      color: row.color,
      label: row.id,
      shortLabel: row.shortLabel,
      labelPoint: behind ? [(x1 + x2) / 2, y1 + block.settings.fontSize + 2] : [(x1 + x2) / 2, (y1 + y2) / 2],
      rotation: 0,
      length: x2 - x1,
      thickness: behind ? block.settings.fontSize * 2 : y2 - y1,
      behind,
      settings: block.settings,
      datasetId: block.id
    });
  };
  timescales.forEach((block) => {
    const rows = clippedTimescaleRows(axis, block);
    if (!rows.length) return;
    const { position, bandHeight, levelGap } = block.settings;
    if (position === "behind") {
      finestLevelRows(rows).forEach((row) => addBand(row, treeTop, treeBottom, block, true));
      return;
    }
    const slots = levelSlots(rows);
    const blockHeight = slots.size * bandHeight + (slots.size - 1) * levelGap;
    rows.forEach((row) => {
      const offset = slots.get(row.level) * (bandHeight + levelGap);
      if (position === "above") addBand(row, nextAbove - offset - bandHeight, nextAbove - offset, block, false);
      else addBand(row, nextBelow + offset, nextBelow + offset + bandHeight, block, false);
    });
    if (position === "above") {
      nextAbove -= blockHeight + 4;
      usedAbove = true;
    } else {
      nextBelow += blockHeight + 4;
      usedBelow = true;
    }
  });

  const axisY = above
    ? (usedAbove ? Math.min(topY - margin, nextAbove) : topY - margin)
    : (usedBelow ? Math.max(bottomY + margin, nextBelow) : bottomY + margin);
  const tickLength = 6;
  const labelY = above ? axisY - tickLength - 4 : axisY + tickLength + 3 + fontSize * 0.8;
  const titleY = axis.title ? (above ? labelY - fontSize * 1.5 : labelY + fontSize * 1.5) : null;
  const startX = xForDistance(axis.fromDistance);
  const endX = xForDistance(axis.toDistance);
  const ticks = axis.ticks.map((tick) => ({ x: xForDistance(tick.distance), major: tick.major, label: tick.label }));
  const xs = [startX, endX, ...ticks.map((tick) => tick.x)];
  const halfLabel = fontSize * 3;
  const farY = titleY ?? labelY;
  const bandYs = bands.flatMap((band) => band.points.map((point) => point[1]));
  return {
    kind: "rectangular",
    bands,
    axisY,
    startX,
    endX,
    direction,
    gridTop: above ? axisY : topY - leafGap / 2,
    gridBottom: above ? bottomY + leafGap / 2 : axisY,
    ticks,
    labelY,
    titleY,
    title: axis.title,
    box: {
      left: Math.min(...xs) - halfLabel,
      right: Math.max(...xs) + halfLabel,
      top: Math.min(axisY, above ? farY - fontSize : axisY, ...bandYs) - 2,
      bottom: Math.max(axisY, above ? axisY : farY + fontSize * 0.4, ...bandYs) + 2
    }
  };
}

/**
 * @typedef {object} CircularAxisGeometry
 * @property {"circular"} kind
 * @property {number} startAngle Where the grid's arcs start (radians, the first tip's side).
 * @property {number} endAngle Where they end; 2π past startAngle for a full circle.
 * @property {{ radius: number, major: boolean }[]} rings Grid circles, as layout radii.
 * @property {number[]} axisFrom Axis line start (root side), on the canvas.
 * @property {number[]} axisTo Axis line end (tips).
 * @property {{ point: number[], tickEnd: number[], labelPoint: number[], justification: string, label: string, major: boolean }[]} ticks
 * @property {number[] | null} titlePoint
 * @property {string} title
 * @property {{ left: number, top: number, right: number, bottom: number }} box What the axis line, ticks and labels cover.
 * @property {TimescaleBand[]} bands Timescale bands: strips beside the axis, or rings behind the tree.
 */

/**
 * The circular layout's axis: a line along the radius in the circle's opening (just past the
 * first tip), with ticks and upright labels on its opening side, and grid circles at the ticks
 * across the tips' arc.
 * @param {object} options
 * @param {AxisScale} options.axis
 * @param {(distance: number) => number} options.radiusForDistance Layout radius at a distance from the root.
 * @param {(radius: number, angle: number) => number[]} options.pointAt Canvas point at a layout radius and angle.
 * @param {number} options.firstAngle Angle of the first tip.
 * @param {number} options.lastAngle Angle of the last tip.
 * @param {number} options.leafGap Usual angle between neighbouring tips.
 * @param {number} options.direction 1 when tips go clockwise, -1 otherwise.
 * @param {boolean} options.fullCircle The tips fill the whole circle.
 * @param {Record<string, any>} options.settings timeAxisFontSize.
 * @param {import("../datasets/timescale.js").TimescaleBlock[]} [options.timescales] Rows of bands
 *   beside the axis (both "below" and "above"), stacked outwards in order, or rings behind the tree.
 * @returns {CircularAxisGeometry}
 */
export function circularAxisGeometry({ axis, radiusForDistance, pointAt, firstAngle, lastAngle, leafGap, direction, fullCircle, settings, timescales = [] }) {
  const fontSize = Math.max(1, Number(settings.timeAxisFontSize) || 10);
  const half = leafGap / 2;
  let startAngle = firstAngle - direction * half;
  let endAngle = lastAngle + direction * half;
  if (direction < 0) [startAngle, endAngle] = [endAngle, startAngle];
  if (fullCircle || endAngle - startAngle >= Math.PI * 2 - 1e-6) endAngle = startAngle + Math.PI * 2;
  // The axis runs in the opening, a tip gap before the first tip.
  const axisAngle = firstAngle - direction * leafGap;
  // Round the circle towards the opening (away from the first tip).
  const outside = -direction;
  const tangent = [-Math.sin(axisAngle) * outside, Math.cos(axisAngle) * outside];
  const radius = (distance) => Math.max(0, radiusForDistance(distance));
  const offsetPoint = (point, length) => [point[0] + tangent[0] * length, point[1] + tangent[1] * length];
  const justification = Math.abs(tangent[0]) < 0.3 ? "center" : tangent[0] > 0 ? "left" : "right";
  // Labels sit beside the tick, centred on it vertically (upright text, baseline a little lower).
  const baselineShift = Math.abs(tangent[0]) < 0.3 ? (tangent[1] > 0 ? fontSize * 0.9 : -2) : fontSize * 0.35;
  const tickLength = 6;

  /** @type {TimescaleBand[]} */
  const bands = [];
  let stripOffset = 4;
  const rayPoint = (distance, offset) => offsetPoint(pointAt(radius(distance), axisAngle), offset);
  timescales.forEach((block) => {
    const rows = clippedTimescaleRows(axis, block);
    if (!rows.length) return;
    const { position, bandHeight, levelGap } = block.settings;
    if (position === "behind") {
      // Rings across the tips' arc, their names along the first tip's edge.
      const edgeAngle = direction > 0 ? startAngle : endAngle;
      const steps = Math.max(8, Math.ceil((endAngle - startAngle) / (Math.PI / 90)));
      const arc = (r, reverse) => {
        const points = Array.from({ length: steps + 1 }, (_, index) => pointAt(r, startAngle + ((endAngle - startAngle) * index) / steps));
        return reverse ? points.reverse() : points;
      };
      finestLevelRows(rows).forEach((row) => {
        const inner = radius(row.from);
        const outer = radius(row.to);
        const from = pointAt(inner, edgeAngle);
        const to = pointAt(outer, edgeAngle);
        const across = [Math.cos(edgeAngle + Math.PI / 2) * direction, Math.sin(edgeAngle + Math.PI / 2) * direction];
        const middle = pointAt((inner + outer) / 2, edgeAngle);
        const shift = block.settings.fontSize;
        bands.push({
          points: [...arc(outer, false), ...arc(inner, true)],
          color: row.color,
          label: row.id,
          shortLabel: row.shortLabel,
          labelPoint: [middle[0] + across[0] * shift, middle[1] + across[1] * shift],
          rotation: uprightRotation(to[0] - from[0], to[1] - from[1]),
          length: Math.hypot(to[0] - from[0], to[1] - from[1]),
          thickness: block.settings.fontSize * 2,
          behind: true,
          settings: block.settings,
      datasetId: block.id
        });
      });
      return;
    }
    const slots = levelSlots(rows);
    const blockHeight = slots.size * bandHeight + (slots.size - 1) * levelGap;
    rows.forEach((row) => {
      // Level 1 farthest from the axis line, like the rows of a rectangular tree.
      const inner = stripOffset + (slots.size - 1 - slots.get(row.level)) * (bandHeight + levelGap);
      const outer = inner + bandHeight;
      const from = rayPoint(row.from, inner);
      const to = rayPoint(row.to, inner);
      const middleFrom = rayPoint(row.from, (inner + outer) / 2);
      const middleTo = rayPoint(row.to, (inner + outer) / 2);
      bands.push({
        points: [from, to, rayPoint(row.to, outer), rayPoint(row.from, outer)],
        color: row.color,
        label: row.id,
        shortLabel: row.shortLabel,
        labelPoint: [(middleFrom[0] + middleTo[0]) / 2, (middleFrom[1] + middleTo[1]) / 2],
        rotation: uprightRotation(to[0] - from[0], to[1] - from[1]),
        length: Math.hypot(to[0] - from[0], to[1] - from[1]),
        thickness: bandHeight,
        behind: false,
        settings: block.settings,
      datasetId: block.id
      });
    });
    stripOffset += blockHeight + 4;
  });
  // Tick labels go past the strips.
  const labelOffset = (stripOffset > 4 ? stripOffset : 0) + tickLength + 4;

  const ticks = axis.ticks.map((tick) => {
    const point = pointAt(radius(tick.distance), axisAngle);
    const tickEnd = offsetPoint(point, tick.major ? tickLength : tickLength / 2);
    const labelAt = offsetPoint(point, labelOffset);
    return { point, tickEnd, labelPoint: [labelAt[0], labelAt[1] + baselineShift], justification, label: tick.label, major: tick.major };
  });
  const rings = axis.ticks.map((tick) => ({ radius: radius(tick.distance), major: tick.major }));
  const axisFrom = pointAt(radius(axis.fromDistance), axisAngle);
  const axisTo = pointAt(radius(axis.toDistance), axisAngle);
  const outward = [axisTo[0] - axisFrom[0], axisTo[1] - axisFrom[1]];
  const outwardLength = Math.hypot(outward[0], outward[1]) || 1;
  const titlePoint = axis.title
    ? [axisTo[0] + (outward[0] / outwardLength) * (fontSize + 6), axisTo[1] + (outward[1] / outwardLength) * (fontSize + 6) + fontSize * 0.35]
    : null;
  const xs = [axisFrom[0], axisTo[0]];
  const ys = [axisFrom[1], axisTo[1]];
  const addText = (point, text, justify) => {
    const width = String(text).length * fontSize * 0.62;
    const left = justify === "left" ? point[0] : justify === "right" ? point[0] - width : point[0] - width / 2;
    xs.push(left, left + width);
    ys.push(point[1] - fontSize, point[1] + fontSize * 0.3);
  };
  ticks.forEach((tick) => {
    xs.push(tick.tickEnd[0]);
    ys.push(tick.tickEnd[1]);
    if (tick.label) addText(tick.labelPoint, tick.label, tick.justification);
  });
  if (titlePoint) addText(titlePoint, axis.title, "center");
  bands.filter((band) => !band.behind).forEach((band) => band.points.forEach(([x, y]) => {
    xs.push(x);
    ys.push(y);
  }));
  return {
    kind: "circular",
    bands,
    startAngle,
    endAngle,
    rings,
    axisFrom,
    axisTo,
    ticks,
    titlePoint,
    title: axis.title,
    box: { left: Math.min(...xs) - 2, top: Math.min(...ys) - 2, right: Math.max(...xs) + 2, bottom: Math.max(...ys) + 2 }
  };
}
