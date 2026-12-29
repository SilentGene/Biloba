// The items the tree scene is made of: paths, text and groups of them. They only hold geometry and
// styles; paint.js draws them on a canvas and svg.js writes them as SVG.

const kappa = 0.5522847498307936; // handle length of a quarter circle, relative to its radius

/** @type {CanvasRenderingContext2D | null} */
let measuringContext = null;
// For measuring text and reading color names. None in the unit tests, which run without a browser.
function measuring() {
  if (!measuringContext && typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    measuringContext = canvas.getContext("2d", { willReadFrequently: true });
  }
  return measuringContext;
}

export class Point {
  /** @param {any} x a coordinate, an [x, y] array or a point @param {number} [y] */
  constructor(x, y) {
    if (typeof x === "number") {
      this.x = x;
      this.y = y;
    } else if (Array.isArray(x)) {
      this.x = x[0];
      this.y = x[1];
    } else {
      this.x = x.x;
      this.y = x.y;
    }
  }
}

const toPoint = (value) => (value instanceof Point ? value : new Point(value));

export class Box {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  get left() { return this.x; }
  get top() { return this.y; }
  get right() { return this.x + this.width; }
  get bottom() { return this.y + this.height; }
  get center() { return new Point(this.x + this.width / 2, this.y + this.height / 2); }

  // Half of `dx` and `dy` more on each side.
  expand(dx, dy) {
    return new Box(this.x - dx / 2, this.y - dy / 2, this.width + dx, this.height + dy);
  }

  contains({ x, y }) {
    return x >= this.left && x <= this.right && y >= this.top && y <= this.bottom;
  }

  unite(other) {
    const x = Math.min(this.left, other.left);
    const y = Math.min(this.top, other.top);
    return new Box(x, y, Math.max(this.right, other.right) - x, Math.max(this.bottom, other.bottom) - y);
  }
}

// As CanvasRenderingContext2D.transform(a, b, c, d, tx, ty) takes it.
export class Matrix {
  constructor(a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0) {
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.tx = tx;
    this.ty = ty;
  }

  static translation(x, y) {
    return new Matrix(1, 0, 0, 1, x, y);
  }

  /** @param {number} degrees clockwise on screen @param {any} center */
  static rotation(degrees, center) {
    const { x, y } = toPoint(center);
    const angle = (degrees * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return new Matrix(cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos);
  }

  isIdentity() {
    return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.tx === 0 && this.ty === 0;
  }

  // `other` first, then this one.
  appended(other) {
    const { a, b, c, d, tx, ty } = this;
    return new Matrix(
      a * other.a + c * other.b, b * other.a + d * other.b,
      a * other.c + c * other.d, b * other.c + d * other.d,
      a * other.tx + c * other.ty + tx, b * other.tx + d * other.ty + ty
    );
  }

  inverted() {
    const { a, b, c, d, tx, ty } = this;
    const det = a * d - b * c;
    return new Matrix(d / det, -b / det, -c / det, a / det, (c * ty - d * tx) / det, (b * tx - a * ty) / det);
  }

  apply(x, y) {
    return new Point(this.a * x + this.c * y + this.tx, this.b * x + this.d * y + this.ty);
  }

  // The box around the transformed `box`.
  applyToBox(box) {
    const corners = [
      this.apply(box.left, box.top), this.apply(box.right, box.top),
      this.apply(box.left, box.bottom), this.apply(box.right, box.bottom)
    ];
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return new Box(left, top, Math.max(...xs) - left, Math.max(...ys) - top);
  }
}

function hslToRgb(hue, s, l) {
  const channel = (n) => {
    const k = (n + (((hue % 360) + 360) % 360) / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

const angleUnits = { turn: 360, rad: 180 / Math.PI, grad: 0.9 };

// [red, green, blue, alpha], each 0-1, of a CSS color.
function parseColor(text) {
  const hex = /^#(?:([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?|([\da-f])([\da-f])([\da-f])([\da-f])?)$/i.exec(text);
  if (hex) {
    const digits = hex.slice(1).filter(Boolean).map((part) => parseInt(part.length === 1 ? part + part : part, 16) / 255);
    return [digits[0], digits[1], digits[2], digits[3] ?? 1];
  }
  const call = /^(rgb|hsl)a?\((.*)\)$/.exec(text);
  if (call) {
    const parts = call[2].trim().split(/[,\s/]+/);
    const numbers = parts.map((part) => parseFloat(part) || 0);
    const alpha = parts.length > 3 ? numbers[3] / (parts[3].endsWith("%") ? 100 : 1) : 1;
    if (call[1] === "hsl") {
      const hue = numbers[0] * (angleUnits[/[a-z]*$/.exec(parts[0])[0]] || 1);
      return [...hslToRgb(hue, numbers[1] / 100, numbers[2] / 100), alpha];
    }
    return [...[0, 1, 2].map((index) => (numbers[index] || 0) / (parts[index]?.endsWith("%") ? 100 : 255)), alpha];
  }
  if (text === "transparent") return [0, 0, 0, 0];
  // A color name; anything else is black.
  const context = measuring();
  if (!context) return [0, 0, 0, 1];
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000000";
  context.fillStyle = text;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255, 1];
}

const channel = (value) => Math.round(Math.min(1, Math.max(0, value)) * 255);

/**
 * A color, or a gradient: `new Color({ gradient: { stops: [[color, offset], …], radial }, origin,
 * destination })`.
 */
export class Color {
  /** @param {any} source a CSS color, another color, a gradient or red (0-1) */
  constructor(source, green = 0, blue = 0, alpha = 1) {
    this.gradient = null;
    this.alpha = alpha;
    if (typeof source === "number") {
      this.rgb = [source, green, blue];
    } else if (source instanceof Color) {
      this.gradient = source.gradient;
      this.rgb = source.rgb;
      this.alpha = source.alpha;
    } else if (source?.gradient) {
      this.gradient = { ...source.gradient, origin: source.origin, destination: source.destination };
    } else {
      const parts = parseColor(String(source));
      this.rgb = parts.slice(0, 3);
      this.alpha = parts[3];
    }
  }

  clone() {
    return new Color(this);
  }

  // Without the alpha.
  get hex() {
    return `#${this.rgb.map((value) => channel(value).toString(16).padStart(2, "0")).join("")}`;
  }

  get css() {
    const rgb = this.rgb.map(channel).join(",");
    return this.alpha < 1 ? `rgba(${rgb},${Math.max(0, this.alpha)})` : `rgb(${rgb})`;
  }
}

// Thousands of items share a few colors: read each only once. Frozen, as they are shared.
const knownColors = new Map();

/** @param {any} value a color, a CSS color, or nothing @returns {Color | null} */
function toColor(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Color) return value;
  let color = knownColors.get(value);
  if (!color) {
    color = new Color(value);
    // Written out once, not for every item drawn.
    Object.defineProperty(color, "css", { value: color.css });
    Object.freeze(color);
    knownColors.set(value, color);
  }
  return color;
}

class Item {
  constructor() {
    /** @type {Group | CompoundPath | null} */
    this.parent = null;
    this.visible = true;
    this.opacity = 1;
    this._fillColor = null;
  }

  get fillColor() { return this._fillColor; }
  set fillColor(value) { this._fillColor = toColor(value); }

  /** Turns the item around `center`, by default its middle. @param {number} degrees @param {any} [center] */
  rotate(degrees, center = this.bounds.center) {
    if (degrees) this.transform(Matrix.rotation(degrees, center));
  }

  /** @param {any} by */
  translate(by) {
    const { x, y } = toPoint(by);
    this.transform(Matrix.translation(x, y));
  }

  remove() {
    if (!this.parent) return;
    this.parent.children.splice(this.parent.children.lastIndexOf(this), 1);
    this.parent = null;
  }

  // The box around what is drawn, stroke included. May be a little larger, never smaller.
  get strokeBounds() { return this.bounds; }
}

// Fills and strokes, as paths and compound paths have them. An undefined style is the default one.
class Shape extends Item {
  constructor() {
    super();
    this._strokeColor = null;
    this._strokeWidth = 1;
    this._strokeCap = "butt";
    this._strokeJoin = "miter";
    this._dashArray = noDashes;
  }

  get strokeColor() { return this._strokeColor; }
  set strokeColor(value) { this._strokeColor = toColor(value); }
  get strokeWidth() { return this._strokeWidth; }
  set strokeWidth(value) { this._strokeWidth = value === undefined ? 1 : value; }
  get strokeCap() { return this._strokeCap; }
  set strokeCap(value) { this._strokeCap = value || "butt"; }
  get strokeJoin() { return this._strokeJoin; }
  set strokeJoin(value) { this._strokeJoin = value || "miter"; }
  get dashArray() { return this._dashArray; }
  set dashArray(value) { this._dashArray = value || noDashes; }

  hasFill() {
    return this._fillColor !== null && this._fillColor.alpha > 0;
  }

  hasStroke() {
    return this._strokeColor !== null && this._strokeColor.alpha > 0 && this._strokeWidth > 0;
  }

  outline() {
    const outline = new Path2D();
    this.trace(outline);
    return outline;
  }

  /** Whether the filled area contains the point (in the browser only). */
  contains({ x, y }) {
    return measuring().isPointInPath(this.outline(), x, y);
  }

  /** Whether the point is at most `distance` from the outline (in the browser only). */
  isNearOutline({ x, y }, distance) {
    const context = measuring();
    context.lineWidth = distance * 2;
    context.lineCap = "round";
    context.lineJoin = "round";
    return context.isPointInStroke(this.outline(), x, y);
  }

  get strokeBounds() {
    if (!this.hasStroke()) return this.bounds;
    const reach = this._strokeWidth * this.strokeReach();
    return this.bounds.expand(reach, reach);
  }
}

const noDashes = Object.freeze([]);
export const miterLimit = 10;

const pathKeys = new Set(["segments", "from", "to", "point", "size", "center", "radius", "sides"]);

// Sets the styles among an item's options.
function setStyles(item, options) {
  for (const key in options) if (!pathKeys.has(key) && key !== "children") item[key] = options[key];
}

export class Segment {
  /** @param {any} point @param {any} [handleIn] relative to the point, like handleOut @param {any} [handleOut] */
  constructor(point, handleIn, handleOut) {
    this.point = toPoint(point);
    this.handleIn = handleIn ? toPoint(handleIn) : null;
    this.handleOut = handleOut ? toPoint(handleOut) : null;
  }
}

export class Path extends Shape {
  /** @param {{ segments?: any[], closed?: boolean, [style: string]: any }} [options] */
  constructor(options) {
    super();
    this.closed = false;
    // x, y of each point.
    /** @type {number[]} */
    this.points = [];
    // The handles before and after each point, relative to it (4 numbers), or null: all straight.
    /** @type {number[] | null} */
    this.handles = null;
    if (options) {
      options.segments?.forEach((segment) => this.add(segment));
      setStyles(this, options);
    }
  }

  /** @param {any} segment a Segment or a point */
  add(segment) {
    if (segment instanceof Segment) {
      const { point, handleIn, handleOut } = segment;
      this.addPoint(point.x, point.y, handleIn?.x, handleIn?.y, handleOut?.x, handleOut?.y);
    } else if (Array.isArray(segment)) {
      this.addPoint(segment[0], segment[1]);
    } else {
      this.addPoint(segment.x, segment.y);
    }
  }

  addPoint(x, y, inX = 0, inY = 0, outX = 0, outY = 0) {
    this.points.push(x, y);
    if (inX || inY || outX || outY) this.needHandles(this.points.length - 2);
    this.handles?.push(inX, inY, outX, outY);
  }

  // `length`: of the points so far.
  needHandles(length = this.points.length) {
    this.handles ??= new Array(length * 2).fill(0);
    return this.handles;
  }

  setHandleOut(index, x, y) {
    const handles = this.needHandles();
    handles[index * 4 + 2] = x;
    handles[index * 4 + 3] = y;
  }

  /** @param {any} point */
  moveTo(point) {
    this.points = [];
    this.handles = null;
    this.add(point);
  }

  /** @param {any} point */
  lineTo(point) {
    this.add(point);
  }

  /** @param {any} handle1 @param {any} handle2 @param {any} to */
  cubicCurveTo(handle1, handle2, to) {
    const { points } = this;
    const first = toPoint(handle1);
    const second = toPoint(handle2);
    const end = toPoint(to);
    this.setHandleOut(points.length / 2 - 1, first.x - points[points.length - 2], first.y - points[points.length - 1]);
    this.addPoint(end.x, end.y, second.x - end.x, second.y - end.y);
  }

  /** The circle's arc from the last point through one point to another. @param {any} throughPoint @param {any} toEnd */
  arcTo(throughPoint, toEnd) {
    const { points } = this;
    const fromX = points[points.length - 2];
    const fromY = points[points.length - 1];
    const through = toPoint(throughPoint);
    const to = toPoint(toEnd);
    // The circle's center, relative to the first point.
    const ax = through.x - fromX;
    const ay = through.y - fromY;
    const bx = to.x - fromX;
    const by = to.y - fromY;
    const cross = 2 * (ax * by - ay * bx);
    if (Math.abs(cross) < 1e-12) {
      this.addPoint(to.x, to.y);
      return;
    }
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const centerX = (by * a2 - ay * b2) / cross;
    const centerY = (ax * b2 - bx * a2) / cross;
    const start = Math.atan2(-centerY, -centerX);
    let extent = Math.atan2(by - centerY, bx - centerX) - start;
    // Clockwise on screen when the point in between lies on that side.
    if (cross > 0) while (extent <= 0) extent += 2 * Math.PI;
    else while (extent >= 0) extent -= 2 * Math.PI;
    const count = Math.ceil((Math.abs(extent) * (180 / Math.PI) - 1e-5) / 90);
    const step = extent / count;
    const z = (4 / 3) * Math.tan(step / 4);
    let x = -centerX;
    let y = -centerY;
    this.setHandleOut(points.length / 2 - 1, -y * z, x * z);
    const cos = Math.cos(step);
    const sin = Math.sin(step);
    for (let index = 1; index <= count; index += 1) {
      [x, y] = [x * cos - y * sin, x * sin + y * cos];
      const last = index === count;
      this.addPoint(
        last ? to.x : fromX + centerX + x, last ? to.y : fromY + centerY + y,
        y * z, -x * z, last ? 0 : -y * z, last ? 0 : x * z
      );
    }
  }

  // Close the path; a last point on top of the first is left out.
  closePath() {
    const { handles, points } = this;
    const last = points.length - 2;
    if (last > 0 && points[0] === points[last] && points[1] === points[last + 1]) {
      points.length = last;
      if (handles) {
        [handles[0], handles[1]] = [handles[last * 2], handles[last * 2 + 1]];
        handles.length = last * 2;
      }
    }
    this.closed = true;
  }

  // Round the corners of a closed path: handles along the line between the two neighbours,
  // `factor` of its length together.
  smooth(factor) {
    const { points } = this;
    const count = points.length / 2;
    const handles = this.needHandles();
    for (let index = 0; index < count; index += 1) {
      const x = points[index * 2];
      const y = points[index * 2 + 1];
      const before = ((index + count - 1) % count) * 2;
      const after = ((index + 1) % count) * 2;
      const toBefore = Math.hypot(points[before] - x, points[before + 1] - y);
      const toAfter = Math.hypot(points[after] - x, points[after + 1] - y);
      const dx = points[before] - points[after];
      const dy = points[before + 1] - points[after + 1];
      const share = (factor * toBefore) / (toBefore + toAfter);
      handles[index * 4] = dx * share;
      handles[index * 4 + 1] = dy * share;
      handles[index * 4 + 2] = dx * (share - factor);
      handles[index * 4 + 3] = dy * (share - factor);
    }
  }

  /** @param {Matrix} matrix */
  transform({ a, b, c, d, tx, ty }) {
    const { handles, points } = this;
    for (let index = 0; index < points.length; index += 2) {
      const x = points[index];
      const y = points[index + 1];
      points[index] = a * x + c * y + tx;
      points[index + 1] = b * x + d * y + ty;
    }
    for (let index = 0; handles && index < handles.length; index += 2) {
      const x = handles[index];
      const y = handles[index + 1];
      handles[index] = a * x + c * y;
      handles[index + 1] = b * x + d * y;
    }
  }

  /**
   * Calls back for each stretch after the first point: its start, the two curve handles and its
   * end (absolute), and whether it is straight.
   */
  eachCurve(callback) {
    const { closed, handles, points } = this;
    const count = points.length / 2;
    for (let index = 1; index < count + (closed ? 1 : 0); index += 1) {
      const from = (index - 1) * 2;
      const to = (index % count) * 2;
      const x0 = points[from];
      const y0 = points[from + 1];
      const x3 = points[to];
      const y3 = points[to + 1];
      const x1 = handles ? x0 + handles[from * 2 + 2] : x0;
      const y1 = handles ? y0 + handles[from * 2 + 3] : y0;
      const x2 = handles ? x3 + handles[to * 2] : x3;
      const y2 = handles ? y3 + handles[to * 2 + 1] : y3;
      callback(x0, y0, x1, y1, x2, y2, x3, y3, x1 === x0 && y1 === y0 && x2 === x3 && y2 === y3, index === count);
    }
  }

  /** @param {CanvasRenderingContext2D | Path2D} target */
  trace(target) {
    const { points } = this;
    if (!points.length) return;
    target.moveTo(points[0], points[1]);
    if (this.handles) {
      this.eachCurve((x0, y0, x1, y1, x2, y2, x3, y3, straight) => {
        if (straight) target.lineTo(x3, y3);
        else target.bezierCurveTo(x1, y1, x2, y2, x3, y3);
      });
    } else {
      for (let index = 2; index < points.length; index += 2) target.lineTo(points[index], points[index + 1]);
    }
    if (this.closed) target.closePath();
  }

  get bounds() {
    const { points } = this;
    if (!points.length) return new Box(0, 0, 0, 0);
    const min = [points[0], points[1]];
    const max = [points[0], points[1]];
    const include = (axis, value) => {
      if (value < min[axis]) min[axis] = value;
      if (value > max[axis]) max[axis] = value;
    };
    for (let index = 2; index < points.length; index += 1) include(index % 2, points[index]);
    if (this.handles) {
      this.eachCurve((x0, y0, x1, y1, x2, y2, x3, y3, straight) => {
        if (straight) return;
        curveExtremes(x0, x1, x2, x3, (value) => include(0, value));
        curveExtremes(y0, y1, y2, y3, (value) => include(1, value));
      });
    }
    return new Box(min[0], min[1], max[0] - min[0], max[1] - min[1]);
  }

  // How far the stroke reaches beyond the points, in half stroke widths: pointed (mitered) corners
  // and square ends stick out.
  strokeReach() {
    let reach = this._strokeCap === "square" && !this.closed ? Math.SQRT2 : 1;
    if (this._strokeJoin === "round") return reach;
    let previous = null;
    let first = null;
    const corner = (into, out) => {
      if (!into || !out) return;
      // 1 / sin(half the angle between the two sides).
      const miter = Math.sqrt(2 / Math.max(1e-9, 1 + into[0] * out[0] + into[1] * out[1]));
      if (miter <= miterLimit * 1.001) reach = Math.max(reach, miter);
    };
    const direction = (dx, dy) => {
      const length = Math.hypot(dx, dy);
      return length ? [dx / length, dy / length] : null;
    };
    this.eachCurve((x0, y0, x1, y1, x2, y2, x3, y3) => {
      const start = direction(x1 - x0, y1 - y0) || direction(x2 - x0, y2 - y0) || direction(x3 - x0, y3 - y0);
      if (!start) return;
      corner(previous, start);
      first ||= start;
      previous = direction(x3 - x2, y3 - y2) || direction(x3 - x1, y3 - y1) || direction(x3 - x0, y3 - y0);
    });
    if (this.closed) corner(previous, first);
    return reach;
  }
}

// Calls back with the highest and lowest values a cubic Bézier curve takes between its ends.
function curveExtremes(v0, v1, v2, v3, callback) {
  const a = 3 * (v1 - v2) - v0 + v3;
  const b = 2 * (v0 + v2) - 4 * v1;
  const c = v1 - v0;
  const root = Math.sqrt(b * b - 4 * a * c);
  const times = Math.abs(a) < 1e-12 ? [-c / b] : [(-b + root) / (2 * a), (-b - root) / (2 * a)];
  for (const t of times) {
    if (!(t > 0 && t < 1)) continue;
    const u = 1 - t;
    callback(u * u * u * v0 + 3 * u * u * t * v1 + 3 * u * t * t * v2 + t * t * t * v3);
  }
}

const isPointLike = (value) => value instanceof Point || Array.isArray(value);

Path.Circle = class Circle extends Path {
  /** @param {any} center or options: `center`, `radius` and styles @param {number} [radius] */
  constructor(center, radius) {
    super();
    const options = isPointLike(center) ? { center, radius } : center;
    const { x, y } = toPoint(options.center);
    const r = options.radius;
    const k = r * kappa;
    this.addPoint(x - r, y, 0, k, 0, -k);
    this.addPoint(x, y - r, -k, 0, k, 0);
    this.addPoint(x + r, y, 0, -k, 0, k);
    this.addPoint(x, y + r, k, 0, -k, 0);
    this.closed = true;
    setStyles(this, options);
  }
};

Path.Rectangle = class Rectangle extends Path {
  /** @param {any} options `from` and `to`, `point` and `size`, or `center` and `size`; the corners' `radius`; styles */
  constructor(options) {
    super();
    let left;
    let top;
    let width;
    let height;
    if (options.from) {
      left = Math.min(options.from[0], options.to[0]);
      top = Math.min(options.from[1], options.to[1]);
      width = Math.abs(options.to[0] - options.from[0]);
      height = Math.abs(options.to[1] - options.from[1]);
    } else {
      [width, height] = options.size;
      [left, top] = options.point || [options.center[0] - width / 2, options.center[1] - height / 2];
    }
    const right = left + width;
    const bottom = top + height;
    const rx = Math.min(options.radius || 0, width / 2);
    const ry = Math.min(options.radius || 0, height / 2);
    if (options.radius) {
      const kx = rx * kappa;
      const ky = ry * kappa;
      this.addPoint(left + rx, bottom, 0, 0, -kx, 0);
      this.addPoint(left, bottom - ry, 0, ky);
      this.addPoint(left, top + ry, 0, 0, 0, -ky);
      this.addPoint(left + rx, top, -kx, 0);
      this.addPoint(right - rx, top, 0, 0, kx, 0);
      this.addPoint(right, top + ry, 0, -ky);
      this.addPoint(right, bottom - ry, 0, 0, 0, ky);
      this.addPoint(right - rx, bottom, kx, 0);
    } else {
      this.points = [left, bottom, left, top, right, top, right, bottom];
    }
    this.closed = true;
    setStyles(this, options);
  }
};

Path.Line = class Line extends Path {
  /** @param {any} options `from`, `to` and styles */
  constructor(options) {
    super();
    this.add(options.from);
    this.add(options.to);
    setStyles(this, options);
  }
};

// Points around `center`, clockwise from the top, turned by `turn` degrees.
function addAround(path, center, count, turn, radiusOf) {
  const { x, y } = toPoint(center);
  for (let index = 0; index < count; index += 1) {
    const angle = ((360 / count) * index + turn) * (Math.PI / 180);
    const radius = radiusOf(index);
    path.addPoint(x + Math.sin(angle) * radius, y - Math.cos(angle) * radius);
  }
  path.closed = true;
}

Path.Triangle = class Triangle extends Path {
  /** Equal sides, a corner at the top. @param {any} center @param {number} radius */
  constructor(center, radius) {
    super();
    addAround(this, center, 3, -120, () => radius);
  }
};

Path.Star = class Star extends Path {
  /** An inner point at the top. @param {any} center @param {number} tips @param {number} innerRadius @param {number} outerRadius */
  constructor(center, tips, innerRadius, outerRadius) {
    super();
    addAround(this, center, tips * 2, 0, (index) => (index % 2 ? outerRadius : innerRadius));
  }
};

/** Several paths filled and stroked as one, with one style. */
export class CompoundPath extends Shape {
  /** @param {{ children?: Path[], [style: string]: any }} options */
  constructor(options) {
    super();
    /** @type {Path[]} */
    this.children = options.children || [];
    setStyles(this, options);
  }

  get closed() {
    return this.children.every((child) => child.closed);
  }

  /** @param {Path} path */
  addChild(path) {
    this.children.push(path);
  }

  transform(matrix) {
    this.children.forEach((child) => child.transform(matrix));
  }

  trace(target) {
    this.children.forEach((child) => child.trace(target));
  }

  get bounds() {
    return uniteBounds(this.children, (child) => child.bounds);
  }

  strokeReach() {
    return this.children.reduce((reach, child) => Math.max(reach, child.strokeReach()), Math.SQRT2);
  }
}

function uniteBounds(items, boundsOf) {
  return items.reduce((bounds, item) => {
    const box = boundsOf(item);
    return bounds ? bounds.unite(box) : box;
  }, null) || new Box(0, 0, 0, 0);
}

/** Text from a point on its first baseline; one line below another. */
export class PointText extends Item {
  /** @param {{ [style: string]: any }} [options] */
  constructor(options) {
    super();
    this.matrix = new Matrix();
    this._content = "";
    this.lines = [""];
    this._fillColor = toColor("#000000");
    this.fontFamily = "sans-serif";
    this.fontSize = 12;
    // May start with "italic".
    this.fontWeight = "normal";
    this.justification = "left";
    if (options) {
      const { point, ...styles } = options;
      if (point) this.point = point;
      setStyles(this, styles);
    }
  }

  get fillColor() { return this._fillColor; }
  set fillColor(value) { this._fillColor = toColor(value === undefined ? "#000000" : value); }

  get content() { return this._content; }
  set content(value) {
    this._content = String(value);
    this.lines = this._content.split(/\r\n|\n|\r/);
  }

  set point(value) {
    const { x, y } = toPoint(value);
    this.matrix.tx = x;
    this.matrix.ty = y;
  }

  get font() {
    return `${this.fontWeight} ${this.fontSize}px ${this.fontFamily}`;
  }

  // From one baseline to the next.
  get leading() {
    return this.fontSize * 1.2;
  }

  /** @param {Matrix} matrix */
  transform(matrix) {
    this.matrix = matrix.appended(this.matrix);
  }

  // The box before the item's own matrix.
  localBounds() {
    const { justification, leading, lines } = this;
    const context = measuring();
    let width = 0;
    if (context) {
      if (context.font !== this.font) context.font = this.font;
      for (const line of lines) width = Math.max(width, context.measureText(line).width);
    }
    const x = justification === "left" ? 0 : justification === "center" ? -width / 2 : -width;
    return new Box(x, -0.75 * leading, width, lines.length * leading);
  }

  get bounds() {
    return this.matrix.applyToBox(this.localBounds());
  }

  contains({ x, y }) {
    return this.localBounds().contains(this.matrix.inverted().apply(x, y));
  }
}

export class Group extends Item {
  /** @param {any[]} [children] */
  constructor(children = []) {
    super();
    /** @type {any[]} */
    this.children = [];
    // Set on the groups that are moved as a whole; rotate() and translate() change the items.
    this.matrix = new Matrix();
    children.forEach((child) => this.addChild(child));
  }

  get lastChild() {
    return this.children[this.children.length - 1];
  }

  /** @template {Item} T @param {T} item @returns {T} */
  addChild(item) {
    item.remove();
    item.parent = this;
    this.children.push(item);
    return item;
  }

  /** @param {Matrix} matrix */
  transform(matrix) {
    this.children.forEach((child) => child.transform(matrix));
  }

  get bounds() {
    return uniteBounds(this.children, (child) => child.bounds);
  }

  get strokeBounds() {
    return uniteBounds(this.children, (child) => child.strokeBounds);
  }

  /** The coordinates in this group of a point on the canvas. @param {number[]} point */
  globalToLocal([x, y]) {
    let matrix = this.matrix;
    for (let group = this.parent; group; group = group.parent) matrix = /** @type {Group} */ (group).matrix.appended(matrix);
    return matrix.inverted().apply(x, y);
  }
}
