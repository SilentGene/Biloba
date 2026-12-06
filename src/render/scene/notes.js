// The project notes, drawn in screen space in the canvas's bottom-left corner (Notes switch in the
// left sidebar). Returns the text item, or null when there is nothing to draw.
export const notesTextColor = "#565656";
const notesMargin = 24;
const notesFontSize = 12;

export function drawNotes({ createText, notes, viewHeight }) {
  const content = String(notes || "").replace(/\r\n?/g, "\n").trimEnd();
  if (!content.trim()) return null;
  const text = createText(content, [notesMargin, notesMargin], {
    fillColor: notesTextColor,
    fontSize: notesFontSize
  });
  // Multi-line text grows downwards from its first baseline: move its bottom onto the margin.
  const bounds = text.bounds;
  text.translate([notesMargin - bounds.left, viewHeight - notesMargin - bounds.bottom]);
  return text;
}
