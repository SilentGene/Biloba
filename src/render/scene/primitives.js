import paper from "paper/dist/paper-core.js";
import { rememberLineBounds } from "./itemBounds.js";

// Lines and text in the tree scene, including leaf label text and its measured bounds.
const SEARCH_MATCH_BACKGROUND = "#ffd84d";

const pointCoordinates = (point) => [point.x, point.y];

export function createDrawingPrimitives({
  contentGroup, labelStyleForNode, leafLabelGeometry, scope, selectedTipIds, settings
}) {
  // While the hover pass collects replacement items, they go to `sink` instead of the scene.
  let sink = null;

  function addContent(item) {
    if (sink) sink.push(item);
    else contentGroup.addChild(item);
    return item;
  }

  function collectContent(draw) {
    const items = [];
    sink = items;
    try {
      draw();
    } finally {
      sink = null;
    }
    return items;
  }

  // createLine / createText put the new item into the active layer, as paper does by default
  // (scale bar, legends and notes rely on that). drawLine / drawText build items that are not
  // inserted anywhere until addContent places them, and set their properties directly: paper's
  // object-literal constructors parse every property name generically, which made building the
  // scene of a 50,000-tip tree several times slower. Both give the same items.
  function buildLine(from, to, options) {
    const line = new scope.Path({ segments: [from, to], insert: false });
    line.strokeColor = options.strokeColor || "#000000";
    line.strokeWidth = options.strokeWidth ?? settings.branchWidth;
    line.strokeCap = options.strokeCap || "round";
    line.opacity = options.opacity ?? 0.92;
    if (options.dashArray !== undefined) line.dashArray = options.dashArray;
    return line;
  }

  function createLine(from, to, options = {}) {
    return insertIntoActiveLayer(buildLine(from, to, options));
  }

  function drawLine(from, to, options = {}) {
    const line = buildLine(from, to, options);
    rememberLineBounds(line, pointCoordinates(line.firstSegment.point), pointCoordinates(line.lastSegment.point), line.strokeWidth);
    return addContent(line);
  }

  function buildText(content, point, options) {
    const fontWeight = options.fontWeight || "normal";
    const fontStyle = options.fontStyle || "normal";
    const text = new scope.PointText({ insert: false });
    text.point = point;
    text.content = content;
    text.fillColor = options.fillColor || settings.labelColor;
    text.fontFamily = options.fontFamily || settings.labelFont || "Arial";
    text.fontSize = options.fontSize || settings.labelSize;
    text.fontWeight = fontStyle === "italic" ? `italic ${fontWeight}` : fontWeight;
    text.justification = options.justification || "left";
    return text;
  }

  // A label with italic runs (<i>…</i> markup, model/labelMarkup.js): one text item per run, set
  // side by side and grouped, so the label moves, rotates and is exported as one piece.
  function buildRunsText(runs, point, options) {
    const [x0, y0] = Array.isArray(point) ? point : [point.x, point.y];
    let advance = 0;
    const items = runs.filter((run) => run.text).map((run) => {
      const item = buildText(run.text, [x0 + advance, y0], {
        ...options,
        justification: "left",
        fontStyle: run.italic ? "italic" : options.fontStyle
      });
      advance += item.bounds.width;
      return item;
    });
    const justification = options.justification || "left";
    const shift = justification === "right" ? -advance : justification === "center" ? -advance / 2 : 0;
    if (shift) items.forEach((item) => item.translate(new scope.Point(shift, 0)));
    const group = new scope.Group({ insert: false });
    group.addChildren(items);
    return group;
  }

  function buildLabelText(content, point, options) {
    return options.runs?.some((run) => run.italic)
      ? buildRunsText(options.runs, point, options)
      : buildText(content, point, options);
  }

  function createText(content, point, options = {}) {
    return insertIntoActiveLayer(buildText(content, point, options));
  }

  function insertIntoActiveLayer(item) {
    scope.project.activeLayer.addChild(item);
    return item;
  }

  const leafTextBounds = new Map();

  // `matched`: the leaf matches the text in the leaf search box (drawn like a highlighter pen).
  function leafTextOptions(target, highlighted = false, matched = false) {
    const labelStyle = labelStyleForNode(target.leaf.id, "tip");
    const selected = selectedTipIds.has(target.leaf.id);
    return {
      fillColor: selected ? "#d92d20" : highlighted ? "#d07b2c" : labelStyle?.color || settings.labelColor,
      background: matched ? SEARCH_MATCH_BACKGROUND : labelStyle?.background,
      backgroundAlpha: matched ? 0.9 : undefined,
      fontSize: target.labelSize,
      fontWeight: selected || highlighted || matched || labelStyle?.bold ? "bold" : "normal",
      fontStyle: labelStyle?.italic ? "italic" : "normal",
      justification: target.justification,
      rotation: (target.rotation || 0) + (target.flip ? 180 : 0),
      rotationCenter: new scope.Point(target.guideTo),
      runs: target.runs
    };
  }

  function measuredLeafTextBounds(leaf) {
    const cached = leafTextBounds.get(leaf.id);
    if (cached) return cached;
    const target = leafLabelGeometry(leaf);
    const options = leafTextOptions(target);
    const text = buildLabelText(target.label, target.textPoint, options);
    if (options.rotation) text.rotate(options.rotation, options.rotationCenter);
    const bounds = {
      left: text.bounds.left,
      right: text.bounds.right,
      top: text.bounds.top,
      bottom: text.bounds.bottom,
      backgroundPadding: options.background ? 5 : 0
    };
    leafTextBounds.set(leaf.id, bounds);
    return bounds;
  }

  function drawText(content, point, options = {}) {
    const text = buildLabelText(content, point, options);
    let group = null;
    if (options.background) {
      const bounds = text.bounds.expand(5, 3);
      const fillColor = new paper.Color(options.background);
      fillColor.alpha = options.backgroundAlpha ?? 0.75;
      const background = new scope.Path.Rectangle({
        from: [bounds.left, bounds.top],
        to: [bounds.right, bounds.bottom],
        radius: 2,
        fillColor
      });
      group = new scope.Group([background, text]);
      addContent(group);
    } else {
      addContent(text);
    }
    const rotateTarget = group || text;
    if (options.rotation) rotateTarget.rotate(options.rotation, options.rotationCenter || point);
    return text;
  }

  return {
    addContent, collectContent, createLine, createText, drawLine, drawText, leafTextOptions,
    measuredLeafTextBounds
  };
}
