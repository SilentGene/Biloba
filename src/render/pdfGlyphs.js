// Characters that no font of the PDF has, drawn as shapes: outlines of the fonts installed on the
// computer, read by the desktop side (src-tauri/src/glyphs.rs). Such text looks right at any size
// but cannot be selected or searched in the PDF.
const svgNamespace = "http://www.w3.org/2000/svg";
// How far browsers slant a font without italics.
const obliqueSlant = 0.25;

/** @typedef {{ character: string, path: string, advance: number, units_per_em: number, bold: boolean }} GlyphOutline */

// Scripts whose letters change shape or order with their neighbours (Hebrew and Arabic to Myanmar,
// Khmer, Mongolian): drawing them one by one would misspell them.
const needsShaping = /[\u0590-\u109f\u1780-\u18af\ufb1d-\ufdff\ufe70-\ufeff]/;

/** Whether a character can be drawn on its own (no joiners, combining marks or complex scripts). */
export function canDrawAsShape(char) {
  return !needsShaping.test(char) && !/[\p{M}\p{C}\p{Default_Ignorable_Code_Point}]/u.test(char);
}

/** Where each run of a line starts, `x` being the line's anchor point. */
export function runPositions(widths, x, anchor) {
  const total = widths.reduce((sum, width) => sum + width, 0);
  let at = x - (anchor === "end" ? total : anchor === "middle" ? total / 2 : 0);
  return widths.map((width) => {
    const start = at;
    at += width;
    return start;
  });
}

/** The width of a run of outlines at a font size. */
export function glyphsWidth(glyphs, fontSize) {
  return glyphs.reduce((width, glyph) => width + glyph.advance / glyph.units_per_em * fontSize, 0);
}

/** The attributes of the <path> of one outline (font units, y upwards) placed at a baseline point. */
export function glyphPathAttributes(glyph, { x, y, fontSize, fill, bold, italic }) {
  const scale = fontSize / glyph.units_per_em;
  const attributes = {
    d: glyph.path,
    transform: `matrix(${scale} 0 ${italic ? scale * obliqueSlant : 0} ${-scale} ${x} ${y})`,
    fill
  };
  // No bold font has the character: thicken it with an outline.
  if (bold && !glyph.bold) {
    Object.assign(attributes, { stroke: fill, "stroke-width": String(glyph.units_per_em * 0.035), "stroke-linejoin": "round" });
  }
  return attributes;
}

let measuring = null;

function textWidth(text, font) {
  measuring ||= document.createElement("canvas").getContext("2d");
  measuring.font = font;
  return measuring.measureText(text).width;
}

/**
 * Replaces one line of text (`line`: a <text>, or one of its <tspan>s with a place of its own) by a
 * group with a <text> for each run of a font and a <path> for each outline.
 */
export function drawLineWithShapes(line, runs, { embeddedSpan, familyName, bold }) {
  const text = line.closest("text");
  const attribute = (name, fallback) => line.closest(`[${name}]`)?.getAttribute(name) || fallback;
  const create = (name) => text.ownerDocument.createElementNS(svgNamespace, name);
  const fontSize = Number.parseFloat(attribute("font-size", "12"));
  const italic = attribute("font-style", "normal") === "italic";
  const fontOf = (run) => (run.font
    ? `${fontSize}px ${familyName(run.font)}`
    : `${italic ? "italic " : ""}${bold ? "bold " : ""}${fontSize}px ${attribute("font-family", "Arial")}`);
  const widths = runs.map((run) => (run.glyphs ? glyphsWidth(run.glyphs, fontSize) : textWidth(run.text, fontOf(run))));
  const starts = runPositions(widths, Number.parseFloat(attribute("x", "0")), attribute("text-anchor", "start"));
  const y = Number.parseFloat(attribute("y", "0"));

  const group = create("g");
  if (text.hasAttribute("transform")) group.setAttribute("transform", text.getAttribute("transform"));
  text.before(group);
  runs.forEach((run, index) => {
    if (!run.glyphs) {
      const part = text.cloneNode(false);
      part.removeAttribute("transform");
      part.setAttribute("x", String(starts[index]));
      part.setAttribute("y", String(y));
      part.setAttribute("text-anchor", "start");
      part.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
      group.append(part);
      part.append(embeddedSpan(run, part));
      return;
    }
    let x = starts[index];
    for (const glyph of run.glyphs) {
      const path = create("path");
      const attributes = glyphPathAttributes(glyph, { x, y, fontSize, fill: attribute("fill", "#000000"), bold, italic });
      Object.entries(attributes).forEach(([name, value]) => path.setAttribute(name, value));
      for (const name of ["opacity", "fill-opacity"]) {
        if (text.hasAttribute(name)) path.setAttribute(name, text.getAttribute(name));
      }
      if (glyph.path) group.append(path);
      x += glyphsWidth([glyph], fontSize);
    }
  });
  line.remove();
  if (line !== text && !text.firstChild) text.remove();
}
