import { rememberCircleBounds } from "./scene/itemBounds.js";

export function drawSymbol(scope, addContent, point, options) {
  const size = Math.max(0.5, options.size ?? 5);
  const borderWidth = Math.max(0, options.borderWidth ?? 1);
  let shape;
  if (options.shape === "triangle") {
    shape = new scope.Path.RegularPolygon(new scope.Point(point), 3, size);
  } else if (options.shape === "star") {
    shape = new scope.Path.Star(new scope.Point(point), 5, size * 0.45, size);
    shape.rotate(-36, new scope.Point(point));
  } else if (options.shape === "rectangle") {
    shape = new scope.Path.Rectangle({
      point: [point[0] - size, point[1] - size],
      size: [size * 2, size * 2],
      radius: 1
    });
  } else {
    // The positional form: the object-literal one parses its properties far more slowly.
    shape = new scope.Path.Circle(new scope.Point(point), size);
  }
  shape.fillColor = options.fillColor || "#ffffff";
  shape.strokeColor = borderWidth > 0 ? options.borderColor || "#000000" : null;
  shape.strokeWidth = borderWidth;
  if (options.shape !== "triangle" && options.shape !== "star" && options.shape !== "rectangle") {
    rememberCircleBounds(shape, [shape.position.x, shape.position.y], size, borderWidth);
  }
  addContent(shape);
  return shape;
}
