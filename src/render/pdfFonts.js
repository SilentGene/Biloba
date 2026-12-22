// Text outside the PDF's built-in fonts. Those (Helvetica, Times, Courier) only have the
// characters of Windows-1252; Greek or "≥" came out as garbage. Such characters are put into
// <tspan>s of their own, with an embedded font that has them (pdfFontFiles.js); the rest keeps its
// font. Characters without such a font (Chinese …) are drawn as shapes, with the outlines of the
// fonts installed on the computer (desktop app only, pdfGlyphs.js), or else become "?".
import { unzlibSync } from "fflate";
import { bytesToBinaryString } from "./pdfBytes.js";
import { canDrawAsShape, drawLineWithShapes } from "./pdfGlyphs.js";

const svgNamespace = "http://www.w3.org/2000/svg";
const windows1252Extras = new Set("ŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™");

/** Whether the PDF's built-in fonts lack the character. */
export function needsEmbeddedFont(char) {
  return char.codePointAt(0) > 0xff && !windows1252Extras.has(char);
}

/** "U+4e00-4e05,U+4e07" as [[0x4e00, 0x4e05], [0x4e07, 0x4e07]]. */
export function parseUnicodeRange(text) {
  return text.split(",").map((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-");
    return [Number.parseInt(from, 16), Number.parseInt(to, 16)];
  });
}

/**
 * Loads the font files a set of characters needs. Returns a map from each character to its font
 * `{ name, woff, trueType }`; characters that no file has are left out. The files' ranges may
 * claim more than they hold, so the font's own character table decides.
 */
export async function loadFontsFor(chars, files) {
  const candidates = files.map((file) => ({ ...file, ranges: parseUnicodeRange(file.unicodeRange) }));
  const loaded = new Map();
  const load = (file) => {
    if (!loaded.has(file.name)) {
      loaded.set(file.name, file.load().then((woff) => {
        const trueType = woffToTrueType(woff);
        return { name: file.name, woff, trueType, hasCode: characterTable(trueType) };
      }));
    }
    return loaded.get(file.name);
  };
  const fonts = new Map();
  await Promise.all([...new Set(chars)].map(async (char) => {
    const code = char.codePointAt(0);
    // jsPDF reads text by UTF-16 units, so it cannot write characters beyond U+FFFF.
    if (code > 0xffff) return;
    for (const file of candidates) {
      if (!file.ranges.some(([from, to]) => code >= from && code <= to)) continue;
      const font = await load(file);
      if (font.hasCode(code)) {
        fonts.set(char, font);
        return;
      }
    }
  }));
  return fonts;
}

function plainForm(char) {
  const plain = char.normalize("NFKC");
  return [...plain].some(needsEmbeddedFont) ? "?" : plain;
}

/**
 * Splits text into runs of one font each; `font` is null for the built-in fonts. Characters drawn
 * as shapes form runs with `glyphs` (from the map `outlines`). A character that has neither is
 * written plainly ("ﬀ" as "ff") or as "?", so that it does not vanish unnoticed.
 */
export function splitTextByFont(text, fonts, outlines = new Map()) {
  const runs = [];
  for (const char of text) {
    const font = fonts.get(char) ?? null;
    const glyph = font ? null : outlines.get(char);
    const shown = font || glyph || !needsEmbeddedFont(char) ? char : plainForm(char);
    let run = runs.at(-1);
    if (!run || run.font !== font || Boolean(run.glyphs) !== Boolean(glyph)) {
      run = glyph ? { font, text: "", glyphs: [] } : { font, text: "" };
      runs.push(run);
    }
    run.text += shown;
    if (glyph) run.glyphs.push(glyph);
  }
  return runs;
}

/** A WOFF file's bytes as the TrueType font inside it (jsPDF reads only TrueType). */
export function woffToTrueType(woff) {
  const source = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  if (source.getUint32(0) !== 0x774f4646) throw new Error("Not a WOFF font");
  const count = source.getUint16(12);
  const tables = Array.from({ length: count }, (_, index) => {
    const entry = 44 + index * 20;
    const [tag, offset, packedLength, length, checksum] = [0, 4, 8, 12, 16].map((at) => source.getUint32(entry + at));
    const packed = woff.subarray(offset, offset + packedLength);
    return { tag, length, checksum, data: packedLength < length ? unzlibSync(packed) : packed };
  });
  const headerLength = 12 + count * 16;
  const padded = (length) => (length + 3) & ~3;
  const font = new Uint8Array(tables.reduce((total, table) => total + padded(table.length), headerLength));
  const target = new DataView(font.buffer);
  const power = Math.floor(Math.log2(count));
  target.setUint32(0, source.getUint32(4));
  target.setUint16(4, count);
  target.setUint16(6, 2 ** power * 16);
  target.setUint16(8, power);
  target.setUint16(10, count * 16 - 2 ** power * 16);
  let offset = headerLength;
  tables.forEach((table, index) => {
    [table.tag, table.checksum, offset, table.length].forEach((value, field) => {
      target.setUint32(12 + index * 16 + field * 4, value);
    });
    font.set(table.data, offset);
    offset += padded(table.length);
  });
  return font;
}

// Whether a TrueType font has a character (U+0000–U+FFFF), read from its `cmap` table, format 4.
function characterTable(font) {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  let cmap = 0;
  for (let index = 0; index < view.getUint16(4); index += 1) {
    if (view.getUint32(12 + index * 16) === 0x636d6170) cmap = view.getUint32(12 + index * 16 + 8);
  }
  let table = 0;
  for (let index = 0; cmap && index < view.getUint16(cmap + 2); index += 1) {
    const offset = cmap + view.getUint32(cmap + 4 + index * 8 + 4);
    if (view.getUint16(offset) === 4) table = offset;
  }
  if (!table) return () => false;
  const doubled = view.getUint16(table + 6);
  const ends = table + 14;
  const starts = ends + doubled + 2;
  const deltas = starts + doubled;
  const glyphOffsets = deltas + doubled;
  return (code) => {
    for (let at = 0; at < doubled; at += 2) {
      if (code > view.getUint16(ends + at)) continue;
      const start = view.getUint16(starts + at);
      if (code < start) return false;
      const delta = view.getUint16(deltas + at);
      const offset = view.getUint16(glyphOffsets + at);
      if (!offset) return ((code + delta) & 0xffff) !== 0;
      return view.getUint16(glyphOffsets + at + offset + (code - start) * 2) !== 0;
    }
    return false;
  };
}

function inheritedAttribute(element, name) {
  return element.closest(`[${name}]`)?.getAttribute(name) || "";
}

const familyName = (font) => `biloba-${font.name}`;

const isBold = (element) => /bold|[6-9]00/.test(inheritedAttribute(element, "font-weight"));

function embeddedSpan(run, parent) {
  const span = parent.ownerDocument.createElementNS(svgNamespace, "tspan");
  span.textContent = run.text;
  if (!run.font) return span;
  span.setAttribute("font-family", familyName(run.font));
  // Only the regular weight is embedded: bold is drawn with an outline in the text's color.
  if (isBold(parent)) {
    const size = Number.parseFloat(inheritedAttribute(parent, "font-size")) || 12;
    span.setAttribute("stroke", inheritedAttribute(parent, "fill") || "#000000");
    span.setAttribute("stroke-width", String(size * 0.035));
  }
  span.setAttribute("font-weight", "normal");
  span.setAttribute("font-style", "normal");
  return span;
}

// The outlines of the characters no embedded font has, for regular and for bold text.
async function loadOutlines(textNodes, fonts, glyphOutlines) {
  const load = async (bold) => {
    const chars = new Set(textNodes.filter((node) => isBold(node.parentElement) === bold)
      .flatMap((node) => [...node.data])
      .filter((char) => needsEmbeddedFont(char) && !fonts.has(char) && canDrawAsShape(char)));
    const glyphs = chars.size && glyphOutlines ? await glyphOutlines([...chars].join(""), bold) : [];
    return new Map(glyphs.map((glyph) => [glyph.character, glyph]));
  };
  const [regular, bold] = await Promise.all([load(false), load(true)]);
  return (node) => (isBold(node.parentElement) ? bold : regular);
}

/**
 * Makes the SVG's text (changed in place) printable with the PDF's fonts: embeds the fonts it needs
 * and draws characters without one as shapes. `glyphOutlines(characters, bold)` gives the outlines
 * of installed fonts, if the app can read them. Returns a function to call once the PDF is drawn.
 */
export async function embedTextFonts(pdf, svgElement, glyphOutlines = null) {
  const textNodes = [...svgElement.querySelectorAll("text, tspan")]
    .flatMap((element) => [...element.childNodes])
    .filter((node) => node.nodeType === 3 && [...node.data].some(needsEmbeddedFont));
  if (!textNodes.length) return () => {};

  const { pdfFontFiles } = await import("./pdfFontFiles.js");
  const chars = textNodes.flatMap((node) => [...node.data].filter(needsEmbeddedFont));
  const fonts = await loadFontsFor(chars, pdfFontFiles);
  const outlinesFor = await loadOutlines(textNodes, fonts, glyphOutlines);

  // Text is measured with the page's fonts (here and by svg2pdf), so the page needs these as well.
  const pageFonts = await Promise.all([...new Set(fonts.values())].map(async (font) => {
    const family = familyName(font);
    pdf.addFileToVFS(`${family}.ttf`, bytesToBinaryString(font.trueType));
    pdf.addFont(`${family}.ttf`, family, "normal");
    const pageFont = await new FontFace(family, font.woff).load();
    document.fonts.add(pageFont);
    return pageFont;
  }));

  for (const node of textNodes) {
    const parent = node.parentElement;
    const runs = splitTextByFont(node.data, fonts, outlinesFor(node));
    if (runs.some((run) => run.glyphs)) drawLineWithShapes(parent, runs, { embeddedSpan, familyName, bold: isBold(parent) });
    else node.replaceWith(...runs.map((run) => embeddedSpan(run, parent)));
  }
  return () => pageFonts.forEach((font) => document.fonts.delete(font));
}
