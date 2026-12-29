import test from "node:test";
import assert from "node:assert/strict";
import { Color, CompoundPath, Group, Matrix, Path, PointText } from "../src/render/canvas/shapes.js";
import { sceneSvg } from "../src/render/canvas/svg.js";

const write = (...items) => sceneSvg(new Group(items), { minX: -5, minY: 0, width: 100, height: 50 }, "#ffffff");
const text = (content, options = {}) => new PointText({ point: [24, 100], content, fontSize: 10, ...options });
const texts = (svg) => svg.match(/<text\b.*<\/text>/)[0];

test("the drawing has a size, a view box and a background", () => {
  assert.match(write(), /^<svg version="1.1" xmlns="[^"]+" xmlns:xlink="[^"]+" width="100" height="50" viewBox="-5,0,100,50"><rect x="-5" y="0" width="100" height="50" fill="#ffffff"\/><g [^>]*\/><\/svg>$/);
});

test("each line of a text is written as its own tspan, below the one before", () => {
  // 1.2 × the font size apart, as on the canvas; the empty line keeps its height.
  const svg = texts(write(text("First\n  indented\n\nLast")));
  assert.match(svg, /^<text x="24" y="100" xml:space="preserve"/);
  assert.ok(svg.endsWith('<tspan x="24" y="100">First</tspan><tspan x="24" y="112">  indented</tspan><tspan x="24" y="136">Last</tspan></text>'), svg);
});

test("spaces at the ends of a text are kept, as between the runs of an italic label", () => {
  assert.match(texts(write(text(" (Q8PRQ5.1)"))), /xml:space="preserve".*> \(Q8PRQ5\.1\)</);
  assert.doesNotMatch(write(text("One line")), /xml:space/);
});

test("special characters are escaped", () => {
  assert.match(write(text("a < b & \"c\"", { fontFamily: "\"Times New Roman\"" })), /font-family="&quot;Times New Roman&quot;".*>a &lt; b &amp; "c"</);
});

test("italic text is written with a font style, also when a whole group is italic", () => {
  assert.match(write(new Path(), text("A", { fontWeight: "italic bold" })), /<text [^>]*font-style="italic" font-weight="bold"/);
  const svg = write(new Path(), new Group([text("A", { fontWeight: "italic normal" }), text("B", { fontWeight: "italic normal" })]));
  assert.match(svg, /<g [^>]*font-style="italic" font-weight="normal"[^>]*><text x="24" y="100">A</);
});

test("what the items of a group share is written once, on the group", () => {
  const line = (strokeWidth) => new Path({ segments: [[0, 0], [10, 0]], strokeColor: "#ff0000", strokeWidth });
  const svg = write(new Path({ strokeColor: "#000000" }), new Group([line(1), line(2)]));
  assert.match(svg, /<g stroke="#ff0000"><path d="M0,0h10" stroke-width="1"\/><path d="M0,0h10" stroke-width="2"\/><\/g>/);
});

test("half-transparent colors and items keep their opacity", () => {
  const color = new Color("#ff0000");
  color.alpha = 0.25;
  assert.match(write(new Path({ segments: [[0, 0], [5, 5]], fillColor: color, opacity: 0.5 }), new Path()), /<path d="M0,0l5,5" fill-opacity="0.25" fill="#ff0000" [^>]*opacity="0.5"\/>/);
});

test("gradients are defined once and referred to", () => {
  const color = new Color({ gradient: { stops: [[new Color(1, 0, 0, 0.1), 0.2], [new Color(1, 0, 0), 1]], radial: true }, origin: { x: 1, y: 2 }, destination: { x: 4, y: 6 } });
  const svg = write(new Path({ fillColor: color }), new Path({ fillColor: color }), new Path());
  assert.match(svg, /<defs><radialGradient cx="1" cy="2" r="5" gradientUnits="userSpaceOnUse" id="color-1"><stop offset="0.2" stop-color="#ff0000" stop-opacity="0.1"\/><stop offset="1" stop-color="#ff0000"\/><\/radialGradient><\/defs>/);
  assert.equal(svg.match(/url\(#color-1\)/g).length, 2);
});

test("moved groups, turned text, curves and compound paths", () => {
  const group = new Group([new CompoundPath({ children: [new Path.Rectangle({ point: [0, 0], size: [2, 3] }), new Path.Line({ from: [0, 0], to: [0, 4] })] })]);
  group.matrix = new Matrix(2, 0, 0, 2, 10, 20);
  const turned = text("A", { point: [10, 0] });
  turned.rotate(90, [0, 0]);
  const svg = write(group, turned, new Path.Circle([5, 5], 1));
  assert.match(svg, /<g transform="translate\(10,20\) scale\(2,2\)"[^>]*><path d="M0,3v-3h2v3zM0,0v4"/);
  assert.match(svg, /<text x="10" y="0" transform="rotate\(90\)"/);
  assert.match(svg, /<path d="M4,5c0,-0.55228 0.44772,-1 1,-1c0.55228,0 1,0.44772 1,1/);
});
