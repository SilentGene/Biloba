import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  loadFontsFor, needsEmbeddedFont, parseUnicodeRange, splitTextByFont, woffToTrueType
} from "../src/render/pdfFonts.js";

const greek = { name: "greek" };
const math = { name: "math" };
const fonts = new Map([["α", greek], ["≥", math]]);

const readFont = (path) => new Uint8Array(readFileSync(new URL(`../node_modules/@fontsource/${path}`, import.meta.url)));

test("only characters outside Windows-1252 need an embedded font", () => {
  assert.deepEqual([..."aé–“™"].filter(needsEmbeddedFont), []);
  assert.deepEqual([..."中≥α，"].filter(needsEmbeddedFont), [..."中≥α，"]);
});

test("unicode ranges are read as pairs", () => {
  assert.deepEqual(parseUnicodeRange("U+4e00-4e05,U+4e07"), [[0x4e00, 0x4e05], [0x4e07, 0x4e07]]);
});

test("text is split into runs of one font", () => {
  assert.deepEqual(splitTextByFont("MAG α≥95", fonts), [
    { font: null, text: "MAG " },
    { font: greek, text: "α" },
    { font: math, text: "≥" },
    { font: null, text: "95" }
  ]);
});

test("Chinese text, which has no font, becomes question marks", () => {
  assert.deepEqual(splitTextByFont("MAG 中文，", fonts), [{ font: null, text: "MAG ??," }]);
});

test("characters with outlines form runs of their own", () => {
  const outlines = new Map([..."中文"].map((character) => [character, { character }]));
  assert.deepEqual(splitTextByFont("a中文≥字", fonts, outlines), [
    { font: null, text: "a" },
    { font: null, text: "中文", glyphs: [{ character: "中" }, { character: "文" }] },
    { font: math, text: "≥" },
    { font: null, text: "?" }
  ]);
});

test("a character no font has becomes one question mark", () => {
  assert.deepEqual(splitTextByFont("a\u{20000}b", fonts), [{ font: null, text: "a?b" }]);
});

test("a subscript no font has becomes the plain digit", () => {
  assert.deepEqual(splitTextByFont("CO₂", fonts), [{ font: null, text: "CO2" }]);
});

test("a WOFF file is unpacked into the TrueType font inside it", () => {
  const woff = readFont("roboto/files/roboto-greek-400-normal.woff");
  const font = woffToTrueType(woff);
  const view = new DataView(font.buffer);
  assert.equal(view.getUint32(0), 0x00010000);
  // The size a WOFF header gives for the unpacked font.
  assert.equal(font.length, new DataView(woff.buffer, woff.byteOffset).getUint32(16));
  const tables = new Map(Array.from({ length: view.getUint16(4) }, (_, index) => {
    const entry = 12 + index * 16;
    return [String.fromCharCode(...font.subarray(entry, entry + 4)), view.getUint32(entry + 8)];
  }));
  assert.equal(view.getUint32(tables.get("head") + 12), 0x5f0f3cf5);
});

test("fonts are chosen by the characters they really have", async () => {
  const file = (name, unicodeRange, path) => ({ name, unicodeRange, load: async () => readFont(path) });
  const files = [
    file("greek", "U+370-3ff,U+2265", "roboto/files/roboto-greek-400-normal.woff"),
    file("math", "U+2200-22ff,U+4e00-9fff", "roboto/files/roboto-math-400-normal.woff"),
    { name: "unused", unicodeRange: "U+400-4ff", load: () => assert.fail("not needed") }
  ];
  const found = await loadFontsFor([..."α≥中≥"], files);
  assert.deepEqual([...found].map(([char, font]) => [char, font.name]).sort(), [["α", "greek"], ["≥", "math"]]);
});
