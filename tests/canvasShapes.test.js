import test from "node:test";
import assert from "node:assert/strict";
import paper from "paper/dist/paper-core.js";
import * as shapes from "../src/render/canvas/shapes.js";

// The scene was drawn with paper.js before; its geometry is the reference for the shapes here.
const scope = new paper.PaperScope();
scope.setup(new scope.Size(200, 200));

const paperNumbers = (path) => path.segments.flatMap(({ point, handleIn, handleOut }) => [
  point.x, point.y, handleIn.x, handleIn.y, handleOut.x, handleOut.y
]);
const numbers = ({ handles, points }) => Array.from({ length: points.length / 2 }, (_, index) => [
  points[index * 2], points[index * 2 + 1], ...(handles ? handles.slice(index * 4, index * 4 + 4) : [0, 0, 0, 0])
]).flat();
const sides = (box) => [box.left, box.top, box.right, box.bottom];

function assertClose(actual, expected, message) {
  assert.equal(actual.length, expected.length, message);
  actual.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 1e-6, `${message}, ${index}: ${value} instead of ${expected[index]}`));
}

function assertSamePath(actual, expected, message) {
  assert.equal(actual.closed, expected.closed, message);
  assertClose(numbers(actual), paperNumbers(expected), message);
  assertClose(sides(actual.bounds), sides(expected.bounds), `${message} bounds`);
}

// The same drawing steps with either library.
const drawings = {
  circle: (api) => new api.Path.Circle(new api.Point(5, 7), 3),
  "circle by options": (api) => new api.Path.Circle({ center: [5, 7], radius: 3 }),
  rectangle: (api) => new api.Path.Rectangle({ from: [10, 20], to: [4, 50] }),
  "rounded rectangle": (api) => new api.Path.Rectangle({ point: [1, 2], size: [30, 5], radius: 4 }),
  "centered rectangle": (api) => new api.Path.Rectangle({ center: [10, 10], size: [6, 8] }),
  line: (api) => new api.Path.Line({ from: [1, 2], to: [3, -4] }),
  star: (api) => new api.Path.Star(new api.Point(3, 4), 5, 2, 6),
  "turned star": (api) => {
    const star = new api.Path.Star(new api.Point(3, 4), 5, 2, 6);
    star.rotate(-36, new api.Point(3, 4));
    return star;
  },
  "shape turned around its middle": (api) => {
    const shape = new api.Path.Rectangle({ point: [1, 2], size: [30, 20], radius: 4 });
    shape.rotate(45);
    shape.translate(new api.Point(3, 5));
    return shape;
  },
  bracket: (api) => {
    const path = new api.Path();
    path.moveTo(new api.Point(0, 0));
    path.cubicCurveTo(new api.Point(8, 0), new api.Point(1, 9), new api.Point(12, 10));
    path.lineTo(new api.Point(20, 10));
    return path;
  },
  "handles given with the points": (api) => {
    const path = new api.Path();
    path.add(new api.Point(0, 0));
    path.add(new api.Segment(new api.Point(10, 0), new api.Point(-3, 4), new api.Point(3, -4)));
    path.add(new api.Point(20, 5));
    return path;
  },
  "ring cell": (api) => {
    const at = (angle, radius) => new api.Point(Math.cos(angle) * radius, Math.sin(angle) * radius);
    const cell = new api.Path();
    cell.moveTo(at(1, 20));
    cell.arcTo(at(1.6, 20), at(2.2, 20));
    cell.lineTo(at(2.2, 30));
    cell.arcTo(at(1.6, 30), at(1, 30));
    cell.closePath();
    return cell;
  }
};
for (const [from, through, to] of [[0, 0.2, 0.4], [0, -0.2, -0.4], [1, 3, 5], [1, -1, -3], [3, 3.3, 9], [0, 0.01, 6.2]]) {
  drawings[`arc over ${from}, ${through}, ${to}`] = (api) => {
    const at = (angle) => new api.Point(4 + Math.cos(angle) * 9, 5 + Math.sin(angle) * 9);
    const path = new api.Path();
    path.moveTo(at(from));
    path.arcTo(at(through), at(to));
    return path;
  };
}

for (const [name, draw] of Object.entries(drawings)) {
  test(`same points and handles as paper.js: ${name}`, () => assertSamePath(draw(shapes), draw(scope), name));
}

test("a triangle stands on its base", () => {
  assertSamePath(new shapes.Path.Triangle([3, 4], 6), new scope.Path.RegularPolygon(new scope.Point(3, 4), 3, 6), "triangle");
});

test("rounding the corners of a hull gives paper's geometric smoothing", () => {
  const hull = [[0, 0], [30, 5], [40, 30], [10, 45], [-8, 20]];
  const own = new shapes.Path({ segments: hull, closed: true });
  const reference = new scope.Path({ segments: hull, closed: true });
  own.smooth(0.18);
  reference.smooth({ type: "geometric", factor: 0.18 });
  assertSamePath(own, reference, "hull");
});

test("three points on a line give a straight line instead of an arc", () => {
  const path = new shapes.Path();
  path.moveTo([0, 0]);
  path.arcTo([1, 1], [2, 2]);
  assert.deepEqual(path.points, [0, 0, 2, 2]);
  assert.equal(path.handles, null);
});

test("stroke bounds contain those of paper.js, pointed corners and square ends included", () => {
  const shapesToStroke = [
    [[[0, 0], [10, 0], [2, 3]], true, "miter", "butt"],
    [[[0, 0], [10, 1], [0, 2]], false, "miter", "butt"],
    [[[0, 0], [10, 0.1], [0, 0.2]], true, "miter", "butt"],
    [[[0, 0], [10, 10]], false, "miter", "square"],
    [[[0, 0], [10, 0], [2, 3]], true, "round", "round"]
  ];
  for (const [segments, closed, strokeJoin, strokeCap] of shapesToStroke) {
    const style = { segments, closed, strokeJoin, strokeCap, strokeColor: "#000000", strokeWidth: 3 };
    const [left, top, right, bottom] = sides(new shapes.Path(style).strokeBounds);
    const reference = sides(new scope.Path(style).strokeBounds);
    const message = `${JSON.stringify(segments)} ${strokeJoin} ${strokeCap}`;
    assert.ok(left <= reference[0] + 1e-9 && top <= reference[1] + 1e-9 && right >= reference[2] - 1e-9 && bottom >= reference[3] - 1e-9, message);
  }
});

test("colors are read as paper.js reads them", () => {
  for (const color of ["#a1B2c3", "#abc", "#11223344", "rgb(1, 20, 255)", "rgba(1,2,3,0.25)", "hsl(200, 40%, 60%)", "hsla(-30, 100%, 25%, 0.5)", "transparent", ""]) {
    const own = new shapes.Color(color);
    const reference = new scope.Color(color);
    assert.equal(own.css, reference.toCSS(), color);
    assert.equal(own.hex, reference.toCSS(true), color);
    assert.equal(own.alpha, reference.alpha, color);
  }
});

test("a style set to undefined is the default one", () => {
  const path = new shapes.Path({ strokeWidth: undefined, dashArray: undefined, strokeCap: undefined });
  assert.deepEqual([path.strokeWidth, path.dashArray, path.strokeCap, path.strokeColor], [1, [], "butt", null]);
});

test("changing a copied color leaves the items with the original alone", () => {
  const path = new shapes.Path({ fillColor: "#336633" });
  const copy = path.fillColor.clone();
  copy.alpha = 0.3;
  assert.equal(copy.css, "rgba(51,102,51,0.3)");
  assert.equal(new shapes.Path({ fillColor: "#336633" }).fillColor.css, "rgb(51,102,51)");
});

test("text turns around a point and keeps its lines", () => {
  const own = new shapes.PointText({ point: [10, 20], content: "a\nb", fontSize: 10 });
  const reference = new scope.PointText({ point: [10, 20], content: "a\nb", fontSize: 10 });
  for (const text of [own, reference]) {
    text.rotate(30, [5, 5]);
    text.translate([1, -2]);
  }
  const matrix = ({ a, b, c, d, tx, ty }) => [a, b, c, d, tx, ty];
  assertClose(matrix(own.matrix), matrix(reference.matrix), "matrix");
  assertClose(sides(own.bounds), sides(reference.bounds), "bounds");
  assert.deepEqual(own.lines, ["a", "b"]);
});

test("points on the canvas are found in a moved and turned group", () => {
  const inner = new shapes.Group();
  const outer = new shapes.Group([inner]);
  outer.matrix = new shapes.Matrix(2, 0, 0, 2, 10, 20);
  inner.matrix = shapes.Matrix.rotation(90, [0, 0]);
  const { x, y } = inner.globalToLocal([10, 30]);
  assertClose([x, y], [5, 0], "point");
});

test("an item belongs to one group at a time", () => {
  const first = new shapes.Group();
  const second = new shapes.Group();
  const item = first.addChild(new shapes.Path());
  second.addChild(item);
  assert.deepEqual([first.children.length, second.lastChild === item, item.parent === second], [0, true, true]);
  item.remove();
  assert.deepEqual([second.children.length, item.parent], [0, null]);
});
