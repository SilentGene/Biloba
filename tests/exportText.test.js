import test from "node:test";
import assert from "node:assert/strict";
import paper from "paper/dist/paper-core.js";
import { exportTextLines, withFontStyles } from "../src/render/scene/exportText.js";

const scope = new paper.PaperScope();
scope.setup(new scope.Size(200, 200));

// The few DOM methods the export callback uses.
function fakeElement(tag, attributes = {}, textContent = "") {
  const values = { ...attributes };
  return {
    tag,
    children: [],
    textContent,
    ownerDocument: { createElementNS: (_namespace, name) => fakeElement(name) },
    getAttribute: (name) => values[name] ?? null,
    setAttribute: (name, value) => { values[name] = value; },
    setAttributeNS: (_namespace, name, value) => { values[name] = value; },
    appendChild(child) { this.children.push(child); }
  };
}

function exported(content) {
  const item = new scope.PointText({ insert: false });
  item.content = content;
  item.fontSize = 10;
  return exportTextLines(item, fakeElement("text", { x: "24", y: "100" }, content));
}

test("each line of a text is exported as its own tspan, below the one before", () => {
  const node = exported("First\n  indented\n\nLast");
  assert.equal(node.textContent, "");
  assert.equal(node.getAttribute("xml:space"), "preserve");
  // 1.2 × the font size apart, as paper draws them; the empty line keeps its height.
  assert.deepEqual(
    node.children.map((span) => [span.tag, span.getAttribute("x"), span.getAttribute("y"), span.textContent]),
    [["tspan", "24", "100", "First"], ["tspan", "24", "112", "  indented"], ["tspan", "24", "136", "Last"]]
  );
});

test("a text of one line is exported unchanged", () => {
  const node = exported("One line");
  assert.equal(node.textContent, "One line");
  assert.equal(node.children.length, 0);
  assert.equal(node.getAttribute("xml:space"), null);
});

test("spaces at the ends of a text are kept, as between the runs of an italic label", () => {
  const node = exported(" (Q8PRQ5.1)");
  assert.equal(node.textContent, " (Q8PRQ5.1)");
  assert.equal(node.getAttribute("xml:space"), "preserve");
});

test("italic text is exported with a font style, keeping its weight", () => {
  assert.equal(
    withFontStyles('<text x="1" font-weight="italic normal">A</text><text font-weight="italic bold">B</text><text font-weight="bold">C</text>'),
    '<text x="1" font-style="italic" font-weight="normal">A</text><text font-style="italic" font-weight="bold">B</text><text font-weight="bold">C</text>'
  );
});

test("a name that is italic as a whole stays italic: paper writes its weight on the group", () => {
  assert.equal(
    withFontStyles('<g font-family="Arial" font-weight="italic normal" font-size="15"><text x="1">A</text></g>'),
    '<g font-family="Arial" font-style="italic" font-weight="normal" font-size="15"><text x="1">A</text></g>'
  );
});
