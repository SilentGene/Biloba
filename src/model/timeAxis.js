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
  return { timeMode, fromDistance, toDistance: height, ticks, title };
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
 * @returns {RectangularAxisGeometry}
 */
export function rectangularAxisGeometry({ axis, xForDistance, topY, bottomY, leafGap, settings }) {
  const above = settings.timeAxisPosition === "above";
  const direction = above ? -1 : 1;
  const fontSize = Math.max(1, Number(settings.timeAxisFontSize) || 10);
  const margin = Math.max(leafGap / 2, 8) + 8;
  const axisY = above ? topY - margin : bottomY + margin;
  const tickLength = 6;
  const labelY = above ? axisY - tickLength - 4 : axisY + tickLength + 3 + fontSize * 0.8;
  const titleY = axis.title ? (above ? labelY - fontSize * 1.5 : labelY + fontSize * 1.5) : null;
  const startX = xForDistance(axis.fromDistance);
  const endX = xForDistance(axis.toDistance);
  const ticks = axis.ticks.map((tick) => ({ x: xForDistance(tick.distance), major: tick.major, label: tick.label }));
  const xs = [startX, endX, ...ticks.map((tick) => tick.x)];
  const halfLabel = fontSize * 3;
  const farY = titleY ?? labelY;
  return {
    kind: "rectangular",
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
      top: Math.min(axisY, above ? farY - fontSize : axisY) - 2,
      bottom: Math.max(axisY, above ? axisY : farY + fontSize * 0.4) + 2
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
 * @returns {CircularAxisGeometry}
 */
export function circularAxisGeometry({ axis, radiusForDistance, pointAt, firstAngle, lastAngle, leafGap, direction, fullCircle, settings }) {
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
  const ticks = axis.ticks.map((tick) => {
    const point = pointAt(radius(tick.distance), axisAngle);
    const tickEnd = offsetPoint(point, tick.major ? tickLength : tickLength / 2);
    const labelAt = offsetPoint(point, tickLength + 4);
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
  return {
    kind: "circular",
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
