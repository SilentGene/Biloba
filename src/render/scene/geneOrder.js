import {
  geneStyle,
  geneColors,
  geneLegend,
  geneTicks,
} from "../../datasets/geneOrder.js";

export function geneOutline(shape, tail, tip, center, h) {
  const length = Math.abs(tip - tail);
  const sign = Math.sign(tip - tail);
  const top = center - h * 0.46,
    bottom = center + h * 0.46;
  if (shape === "none")
    return [
      [tail, top],
      [tip, top],
      [tip, bottom],
      [tail, bottom],
    ];
  const head = Math.min(length * 0.45, h * 0.53),
    neck = tip - sign * head;
  if (shape === "thin") {
    const dy = h * 0.18;
    return [
      [tail, center - dy],
      [neck, center - dy],
      [neck, top],
      [tip, center],
      [neck, bottom],
      [neck, center + dy],
      [tail, center + dy],
    ];
  }
  const points = [
    [tail, top],
    [neck, top],
    [tip, center],
    [neck, bottom],
    [tail, bottom],
  ];
  if (shape === "swallowtail") points.push([tail + sign * head * 0.62, center]);
  return points;
}
export function createGeneDrawing({
  addContent,
  drawLine,
  drawText,
  heatmapRowForLeaf,
  leafHeatmapRowMap,
  leafGap,
  leaves,
  positions,
  rectPoint,
  rectDatasetStartX,
  rectTop,
  rectHeight,
  scope,
}) {
  return function drawGeneDataset(dataset, offset) {
    const map = leafHeatmapRowMap(dataset);
    const rows = [];
    let span = 0;
    for (const leaf of leaves) {
      if (leaf.collapsed || !positions.has(leaf.id)) continue;
      const row = heatmapRowForLeaf(leaf, map);
      if (!row?.span) continue;
      span = Math.max(span, row.span);
      rows.push([row, rectPoint(positions.get(leaf.id))[1]]);
    }
    if (!span) return;
    const colors = geneColors(dataset),
      style = geneStyle(dataset);
    const left = rectDatasetStartX + offset,
      k = style.width / span;
    const ink = "#26343d",
      line = { strokeColor: ink, strokeWidth: 0.8 };
    for (const [row, y] of rows) {
      drawLine([left, y], [left + row.span * k, y], {
        strokeColor: "#849397",
        strokeWidth: 0.9,
      });
      const h = (Math.min(42, leafGap) * style.height) / row.lanes;
      for (const g of row.genes) {
        const center = y + (g.lane - (row.lanes - 1) / 2) * h;
        const a = left + (g.start - row.origin) * k,
          b = left + (g.end - row.origin + 1) * k;

        const [tail, tip] = g.strand === 1 ? [a, b] : [b, a];
        const neck =
          style.shape === "none"
            ? tip
            : tip - g.strand * Math.min((b - a) * 0.45, h * 0.53);
        addContent(
          new scope.Path({
            segments: geneOutline(style.shape, tail, tip, center, h),
            closed: true,
            fillColor: colors[g.column],
            strokeColor: style.stroke ? ink : null,
            strokeWidth: Math.min(style.stroke, h * 0.2, (b - a) * 0.25),
            strokeJoin: "round",
          }),
        );
        const label = dataset.columns[g.column],
          fontSize = Math.min(11, h * 0.64);
        if (
          style.labels &&
          fontSize >= 5 &&
          Math.abs(neck - tail) > label.length * fontSize * 0.85 + 3
        ) {
          drawText(label, [(tail + neck) / 2, center + fontSize * 0.32], {
            fontSize,
            fillColor: ink,
            justification: "center",
            background: "#ffffff",
            backgroundAlpha: 0.82,
          });
        }
      }
    }
    const base = rectTop + rectHeight + leafGap / 2 + 5;
    if (style.axis) {
      drawLine([left, base], [left + style.width, base], line);
      for (const x of geneTicks(span, style.width)) {
        const px = left + x * k;
        drawLine([px, base], [px, base + 4], line);
        drawText(String(x) + (x === span ? " bp" : ""), [px, base + 16], {
          fillColor: ink,
          fontSize: 10,
          justification: x === 0 ? "left" : x === span ? "right" : "center",
        });
      }
    }
    for (const { x, y, i, name } of geneLegend(dataset).entries) {
      addContent(
        new scope.Path.Rectangle({
          from: [left + x, base + y - 8],
          to: [left + x + 11, base + y],
          fillColor: colors[i],
          strokeColor: ink,
          strokeWidth: 0.55,
        }),
      );
      drawText(name, [left + x + 15, base + y], {
        fillColor: ink,
        justification: "left",
        fontSize: 10,
      });
    }
  };
}
