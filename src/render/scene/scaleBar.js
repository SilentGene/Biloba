// The scale bar, drawn in screen space on top of everything. Returns the items it drew so they can
// be replaced when the view changes.
export function drawScaleBar({ branchWidth, createLine, createText, highlighted, length, scale, value }) {
  const sx = 24;
  const sy = 32;
  const scaleBarTickHalfLength = 4;
  const color = highlighted ? "#2f6f3e" : "#000000";
  // The tree lives inside the scaled viewport while the scale bar is drawn
  // in screen space, so mirror the tree's rendered stroke width here,
  // but never thinner than a pixel, so that the bar can be seen however far the tree is zoomed out.
  const width = Math.max(1, branchWidth * scale);
  return [
    createLine([sx, sy], [sx + length, sy], { strokeColor: color, strokeWidth: width, opacity: 1 }),
    createLine([sx, sy - scaleBarTickHalfLength], [sx, sy + scaleBarTickHalfLength], { strokeColor: color, strokeWidth: width, opacity: 1 }),
    createLine([sx + length, sy - scaleBarTickHalfLength], [sx + length, sy + scaleBarTickHalfLength], { strokeColor: color, strokeWidth: width, opacity: 1 }),
    createText(Number(value.toPrecision(3)).toString(), [sx + length / 2, sy + 24], {
      fillColor: color,
      fontSize: 14,
      justification: "center"
    })
  ];
}
