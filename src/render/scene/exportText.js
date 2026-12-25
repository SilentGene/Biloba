// Text of several lines (the project notes) in the exported SVG. paper.js writes a text item's
// whole content into one <text>, where SVG shows a line break as a space. PNG, JPG and PDF are
// made from that SVG, so all of them would show one long line.
const svgNamespace = "http://www.w3.org/2000/svg";
const xmlNamespace = "http://www.w3.org/XML/1998/namespace";

// `onExport` callback of paper's exportSVG: one <tspan> per line, at the places paper draws them.
export function exportTextLines(item, node) {
  if (item.className !== "PointText") return node;
  const content = String(item.content);
  const lines = content.split(/\r\n|\n|\r/);
  // SVG drops spaces at the ends of a text and joins repeated ones. The canvas keeps them: they
  // indent notes, and part the italic runs of a label from the text beside them.
  if (lines.length > 1 || /^\s|\s$|\s\s/.test(content)) {
    node.setAttributeNS(xmlNamespace, "xml:space", "preserve");
  }
  if (lines.length < 2) return node;
  const x = node.getAttribute("x") || "0";
  const top = Number(node.getAttribute("y")) || 0;
  node.textContent = "";
  lines.forEach((line, index) => {
    // Every line has its own y, so an empty one needs no element to keep its height.
    if (!line) return;
    const span = node.ownerDocument.createElementNS(svgNamespace, "tspan");
    span.setAttribute("x", x);
    span.setAttribute("y", String(Number((top + index * item.leading).toFixed(3))));
    span.textContent = line;
    node.appendChild(span);
  });
  return node;
}

// Italic text has the weight "italic bold" in the scene, as paper.js has no font style of its own
// (primitives.js buildText). paper writes that into font-weight, where SVG does not know it; for a
// group whose items all have that weight, into the group's.
export function withFontStyles(svg) {
  return svg.replace(/(<(?:text|g)\b[^>]*?) font-weight="italic ([^"]*)"/g, '$1 font-style="italic" font-weight="$2"');
}
