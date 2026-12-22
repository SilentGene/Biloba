import test from "node:test";
import assert from "node:assert/strict";
import { canDrawAsShape, glyphPathAttributes, glyphsWidth, runPositions } from "../src/render/pdfGlyphs.js";

const glyph = { character: "中", path: "M0 0L500 1000Z", advance: 1000, units_per_em: 1000, bold: false };
const place = { x: 10, y: 20, fontSize: 12, fill: "#123456", bold: false, italic: false };

test("only characters that stand on their own are drawn as shapes", () => {
  assert.deepEqual([..."中か한，\u{20000}\u3000"].filter((char) => !canDrawAsShape(char)), []);
  assert.deepEqual([..."\u05d0\u0628\u0915\u0e01\u0301\u200d\ufe0f"].filter(canDrawAsShape), []);
});

test("runs follow each other from where the anchor puts the line", () => {
  assert.deepEqual(runPositions([10, 20, 30], 100, "start"), [100, 110, 130]);
  assert.deepEqual(runPositions([10, 20, 30], 100, "middle"), [70, 80, 100]);
  assert.deepEqual(runPositions([10, 20, 30], 100, "end"), [40, 50, 70]);
});

test("outlines are scaled to the font size and turned upright", () => {
  assert.equal(glyphsWidth([glyph, glyph], 12), 24);
  assert.deepEqual(glyphPathAttributes(glyph, place), {
    d: glyph.path, transform: "matrix(0.012 0 0 -0.012 10 20)", fill: "#123456"
  });
  assert.equal(glyphPathAttributes(glyph, { ...place, italic: true }).transform, "matrix(0.012 0 0.003 -0.012 10 20)");
});

test("bold is thickened only when the font is not bold itself", () => {
  assert.equal(glyphPathAttributes(glyph, { ...place, bold: true }).stroke, "#123456");
  assert.equal(glyphPathAttributes({ ...glyph, bold: true }, { ...place, bold: true }).stroke, undefined);
});
