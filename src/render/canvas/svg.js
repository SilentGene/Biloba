import { Color, CompoundPath, Group, PointText, miterLimit } from "./shapes.js";

// Writes scene items as SVG. PNG, JPG and PDF images are made from this SVG too.

// Coordinates keep 5 decimals.
const round = (value) => (typeof value === "number" ? Math.round(value * 1e5) / 1e5 : value);
const pair = (x, y) => `${round(x)},${round(y)}`;

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\t": "&#x9;", "\n": "&#xA;", "\r": "&#xD;" };
const escapeText = (text) => String(text).replace(/[&<>]/g, (character) => entities[character]);
const escapeAttribute = (text) => String(text).replace(/[&<>"\t\n\r]/g, (character) => entities[character]);

/** @param {[string, any][]} attributes */
function element(tag, attributes, content = "") {
  const start = `<${tag}${attributes.map(([name, value]) => ` ${name}="${escapeAttribute(round(value))}"`).join("")}`;
  return content ? `${start}>${content}</${tag}>` : `${start}/>`;
}

// The styles of an item in the order they are written. undefined: it has none, or the items of a
// group differ in it.
const styleNames = [
  "fill", "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit",
  "stroke-dasharray", "stroke-dashoffset", "font-family", "font-weight", "font-size", "text-anchor"
];
const anchors = { left: "start", center: "middle", right: "end" };

const itemStyles = (item) => (item instanceof PointText
  ? [item.fillColor, "nonzero", null, 1, "butt", "miter", miterLimit, "", 0, item.fontFamily, item.fontWeight, item.fontSize, anchors[item.justification]]
  : [
    item.fillColor, "nonzero", item.strokeColor, item.strokeWidth, item.strokeCap, item.strokeJoin, miterLimit,
    item.dashArray.join(","), 0, undefined, undefined, undefined, undefined
  ]);

const sameStyle = (a, b) => a === b || Boolean(a instanceof Color && b instanceof Color
  && !a.gradient && !b.gradient && a.alpha === b.alpha && a.rgb.every((value, index) => value === b.rgb[index]));

function pathData(path) {
  const { points } = path;
  if (!points.length) return "";
  const parts = [`M${pair(points[0], points[1])}`];
  path.eachCurve((x0, y0, x1, y1, x2, y2, x3, y3, straight, closing) => {
    const dx = x3 - x0;
    const dy = y3 - y0;
    if (!straight) parts.push(`c${pair(x1 - x0, y1 - y0)} ${pair(x2 - x0, y2 - y0)} ${pair(dx, dy)}`);
    else if (closing) return;
    else if (dx === 0) parts.push(`v${round(dy)}`);
    else if (dy === 0) parts.push(`h${round(dx)}`);
    else parts.push(`l${pair(dx, dy)}`);
  });
  if (path.closed) parts.push("z");
  return parts.join("");
}

// The turning, scaling and skewing of a matrix, as SVG's transform functions.
function linearTransform({ a, b, c, d }) {
  const det = a * d - b * c;
  const length = Math.hypot(a, b);
  const degrees = 180 / Math.PI;
  const angle = Math.atan2(b, a) * degrees;
  const [scaleX, scaleY] = [length, det / length];
  const skew = Math.atan2(a * c + b * d, length * length) * degrees;
  const parts = [];
  if (angle) parts.push(`rotate(${round(angle)})`);
  if (Math.abs(scaleX - 1) > 1e-12 || Math.abs(scaleY - 1) > 1e-12) parts.push(`scale(${pair(scaleX, scaleY)})`);
  if (Math.abs(skew) > 1e-9) parts.push(`skewX(${round(skew)})`);
  return parts;
}

/** @returns {[string, any][]} */
const transformAttribute = (parts) => (parts.length ? [["transform", parts.join(" ")]] : []);

function groupPlace({ matrix }) {
  const parts = linearTransform(matrix);
  if (matrix.tx || matrix.ty) parts.unshift(`translate(${pair(matrix.tx, matrix.ty)})`);
  return transformAttribute(parts);
}

// A text's position is given before its rotation, so it is turned back.
/** @returns {[string, any][]} */
function textPlace({ matrix: { a, b, c, d, tx, ty } }) {
  const det = a * d - b * c;
  return [
    ["x", (tx * d - ty * c) / det], ["y", (ty * a - tx * b) / det],
    ...transformAttribute(linearTransform({ a, b, c, d }))
  ];
}

// SVG has no line breaks: each line of a text of several gets its own <tspan>, and an empty one is
// left out, as every line has its own y.
function textLines(item, x, y) {
  if (item.lines.length < 2) return escapeText(item.content);
  return item.lines.map((line, index) => (line
    ? element("tspan", [["x", x], ["y", Number((round(y) + index * item.leading).toFixed(3))]], escapeText(line))
    : "")).join("");
}

/**
 * @param {Group} layer
 * @param {{ minX: number, minY: number, width: number, height: number }} bounds the part to show
 * @param {string} background a color
 */
export function sceneSvg(layer, { minX, minY, width, height }, background) {
  /** @type {Map<Color, string>} */
  const gradients = new Map();
  // A group has the styles all its items share, worked out once for each group.
  const groupStyles = new Map();

  function stylesOf(item) {
    if (!(item instanceof Group)) return itemStyles(item);
    let styles = groupStyles.get(item);
    if (!styles) {
      item.children.forEach((child) => {
        const other = stylesOf(child);
        styles = styles ? styles.map((value, index) => (sameStyle(value, other[index]) ? value : undefined)) : [...other];
      });
      styles ||= itemStyles(new PointText({ fillColor: null }));
      groupStyles.set(item, styles);
    }
    return styles;
  }

  function gradientUrl(color) {
    if (!gradients.has(color)) {
      const { destination, origin, radial, stops } = color.gradient;
      const place = radial
        ? [["cx", origin.x], ["cy", origin.y], ["r", Math.hypot(destination.x - origin.x, destination.y - origin.y)]]
        : [["x1", origin.x], ["y1", origin.y], ["x2", destination.x], ["y2", destination.y]];
      gradients.set(color, element(radial ? "radialGradient" : "linearGradient", [
        ...place, ["gradientUnits", "userSpaceOnUse"], ["id", `color-${gradients.size + 1}`]
      ], stops.map(([stopColor, offset]) => element("stop", [
        ["offset", offset], ["stop-color", stopColor.hex], ...(stopColor.alpha < 1 ? [["stop-opacity", stopColor.alpha]] : [])
      ])).join("")));
    }
    return `url(#color-${[...gradients.keys()].indexOf(color) + 1})`;
  }

  // Only what differs from the group around the item: SVG passes styles on.
  /** @returns {[string, any][]} */
  function styleAttributes(item, inherited) {
    /** @type {[string, any][]} */
    const attributes = [];
    stylesOf(item).forEach((value, index) => {
      if (inherited && sameStyle(value, inherited[index])) return;
      const name = styleNames[index];
      if (value instanceof Color) {
        if (value.gradient) {
          attributes.push([name, gradientUrl(value)]);
          return;
        }
        if (value.alpha < 1) attributes.push([`${name}-opacity`, value.alpha]);
        attributes.push([name, value.hex]);
      } else if (name === "font-weight" && String(value).startsWith("italic ")) {
        attributes.push(["font-style", "italic"], [name, value.slice("italic ".length)]);
      } else {
        attributes.push([name, value ?? "none"]);
      }
    });
    if (!(item instanceof Group) && Number(item.opacity) !== 1) attributes.push(["opacity", item.opacity]);
    if (!item.visible) attributes.push(["visibility", "hidden"]);
    return attributes;
  }

  function write(item, inherited) {
    const styles = styleAttributes(item, inherited);
    if (item instanceof Group) {
      const own = stylesOf(item);
      return element("g", [...groupPlace(item), ...styles], item.children.map((child) => write(child, own)).join(""));
    }
    if (item instanceof PointText) {
      const place = textPlace(item);
      // SVG drops spaces at the ends of a text and joins repeated ones. The canvas keeps them: they
      // indent notes, and part the italic runs of a label from the text beside them.
      /** @type {[string, any][]} */
      const space = item.lines.length > 1 || /^\s|\s$|\s\s/.test(item.content) ? [["xml:space", "preserve"]] : [];
      return element("text", [...place, ...space, ...styles], textLines(item, place[0][1], place[1][1]));
    }
    const data = item instanceof CompoundPath
      ? item.children.map(pathData).join("")
      : pathData(/** @type {Path} */ (item));
    return element("path", [["d", data], ...styles]);
  }

  const drawing = write(layer, null);
  const definitions = gradients.size ? `<defs>${[...gradients.values()].join("")}</defs>` : "";
  const paper = element("rect", [["x", minX], ["y", minY], ["width", width], ["height", height], ["fill", background]]);
  return element("svg", [
    ["version", "1.1"], ["xmlns", "http://www.w3.org/2000/svg"], ["xmlns:xlink", "http://www.w3.org/1999/xlink"],
    ["width", width], ["height", height], ["viewBox", `${pair(minX, minY)},${pair(width, height)}`]
  ], paper + definitions + drawing);
}
