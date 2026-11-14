import paper from "paper/dist/paper-core.js";

// Lines and text in the tree scene, including leaf label text and its measured bounds.
const SEARCH_MATCH_BACKGROUND = "#ffd84d";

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

  function createLine(from, to, options = {}) {
    return new scope.Path.Line({
      from,
      to,
      strokeColor: options.strokeColor || "#000000",
      strokeWidth: options.strokeWidth ?? settings.branchWidth,
      strokeCap: options.strokeCap || "round",
      opacity: options.opacity ?? 0.92,
      dashArray: options.dashArray
    });
  }

  function drawLine(from, to, options = {}) {
    return addContent(createLine(from, to, options));
  }

  function createText(content, point, options = {}) {
    const fontWeight = options.fontWeight || "normal";
    const fontStyle = options.fontStyle || "normal";
    return new scope.PointText({
      point,
      content,
      fillColor: options.fillColor || settings.labelColor,
      fontFamily: options.fontFamily || settings.labelFont || "Arial",
      fontSize: options.fontSize || settings.labelSize,
      fontWeight: fontStyle === "italic" ? `italic ${fontWeight}` : fontWeight,
      justification: options.justification || "left"
    });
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
      rotationCenter: new scope.Point(target.guideTo)
    };
  }

  function measuredLeafTextBounds(leaf) {
    const cached = leafTextBounds.get(leaf.id);
    if (cached) return cached;
    const target = leafLabelGeometry(leaf);
    const options = leafTextOptions(target);
    const text = createText(target.label, target.textPoint, options);
    if (options.rotation) text.rotate(options.rotation, options.rotationCenter);
    const bounds = {
      left: text.bounds.left,
      right: text.bounds.right,
      top: text.bounds.top,
      bottom: text.bounds.bottom,
      backgroundPadding: options.background ? 5 : 0
    };
    text.remove();
    leafTextBounds.set(leaf.id, bounds);
    return bounds;
  }

  function drawText(content, point, options = {}) {
    const text = createText(content, point, options);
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
