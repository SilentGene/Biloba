import {
  geneAxisTicks,
  geneClusters,
  geneColorMap,
  geneLabelBox,
  geneLanePlace,
  geneOutline,
  geneRowMetrics,
  geneScaleFontSize,
  geneScaleOffset,
  geneScaleTicks,
  geneShowsScale,
  geneStyle,
  geneTrackLayout,
  geneTrackWidth
} from "../../datasets/geneOrder.js";
import { readableTextColor } from "../../datasets/tracks.js";

const ink = "#000000";
const minLabelFontSize = 4;
// Height of capital letters and digits, relative to the font size.
const capHeight = 0.72;

// Gene clusters beside the tips (rectangular layout only): per tip a row of genes at one scale, the
// line they lie on, their axis, and one scale bar along the track below the last tip.
export function createGeneOrderDrawing({
  addContent, drawLine, drawText, heatmapRowForLeaf, isRectangular, leafGap, leafHeatmapRowMap, leaves,
  positions, rectDatasetStartX, rectPoint, rowsBottom, scope, settings
}) {
  // Text widths at 100 px, measured once per text (gene names repeat in every row).
  const widths = new Map();
  function textWidth(text, fontSize) {
    if (!widths.has(text)) {
      const sample = new scope.PointText({ insert: false });
      sample.fontFamily = settings.labelFont;
      sample.fontSize = 100;
      sample.content = text;
      widths.set(text, sample.bounds.width / 100);
    }
    return widths.get(text) * fontSize;
  }

  function drawGene(points, fillColor, style, size) {
    const gene = new scope.Path({ segments: points, closed: true, insert: false });
    gene.fillColor = fillColor;
    // A thick border would hide a very small gene.
    const borderWidth = Math.min(style.borderWidth, size * 0.5);
    if (borderWidth > 0) {
      gene.strokeColor = style.borderColor;
      gene.strokeWidth = borderWidth;
      gene.strokeJoin = "round";
    }
    addContent(gene);
  }

  function drawGeneName(name, style, fillColor, left, right, centerY, height, strand) {
    const box = geneLabelBox(style.shape, left, right, height, strand);
    const fontSize = Math.min(style.labelFontSize, (box.height * 0.9) / capHeight);
    if (fontSize < minLabelFontSize || textWidth(name, fontSize) + 2 > box.width) return;
    drawText(name, [box.center, centerY + (fontSize * capHeight) / 2], {
      fillColor: style.labelColorAuto ? readableTextColor(fillColor) : style.labelColor,
      fontFamily: settings.labelFont,
      fontSize,
      justification: "center"
    });
  }

  function drawClusterAxis(cluster, left, scale, top, metrics) {
    const { axisFontSize: fontSize, tickLength } = metrics;
    const axis = { strokeColor: ink, strokeWidth: 0.6, strokeCap: "butt", opacity: 1 };
    drawLine([left, top], [left + cluster.width * scale, top], axis);
    geneAxisTicks(cluster, cluster.width * scale, (text) => textWidth(text, fontSize)).forEach((tick) => {
      const x = left + tick.left * scale;
      drawLine([x, top], [x, top + tickLength], axis);
      drawText(tick.label, [x, top + tickLength + fontSize * 0.85], {
        fillColor: ink, fontFamily: settings.labelFont, fontSize, justification: "center"
      });
    });
  }

  function drawScaleBar(left, scale, span) {
    const y = rowsBottom + geneScaleOffset(leafGap);
    const line = { strokeColor: ink, strokeWidth: 1, strokeCap: "butt", opacity: 1 };
    drawLine([left, y], [left + span * scale, y], line);
    geneScaleTicks(span, span * scale, (text) => textWidth(text, geneScaleFontSize)).forEach((tick) => {
      const x = left + tick.left * scale;
      drawLine([x, y - 3], [x, y + 3], line);
      if (!tick.label) return;
      drawText(tick.label, [x, y + 4 + geneScaleFontSize], {
        fillColor: ink, fontFamily: settings.labelFont, fontSize: geneScaleFontSize, justification: "center"
      });
    });
  }

  function drawGeneOrderDataset(dataset, trackOffset) {
    if (!isRectangular) return;
    const rowMap = leafHeatmapRowMap({ rows: geneClusters(dataset) });
    const shown = leaves
      .filter((leaf) => !leaf.collapsed && positions.has(leaf.id))
      .map((leaf) => ({ cluster: heatmapRowForLeaf(leaf, rowMap), y: rectPoint(positions.get(leaf.id))[1] }))
      .filter((entry) => entry.cluster);
    const { span, offsetOf } = geneTrackLayout(shown.map((entry) => entry.cluster));
    if (!(span > 0)) return;
    const style = geneStyle(dataset);
    const colors = geneColorMap(dataset);
    const metrics = geneRowMetrics(style, leafGap);
    const trackLeft = rectDatasetStartX + trackOffset;
    const scale = geneTrackWidth(dataset) / span;
    const height = metrics.geneHeight;

    shown.forEach(({ cluster, y }) => {
      const left = trackLeft + offsetOf(cluster) * scale;
      const centerY = y + metrics.geneShift;
      if (style.showMidline && style.midlineWidth > 0) {
        drawLine([left, centerY], [left + cluster.width * scale, centerY], {
          strokeColor: style.midlineColor, strokeWidth: style.midlineWidth, strokeCap: "butt", opacity: 1
        });
      }
      cluster.genes.forEach((gene) => {
        const geneLeft = left + gene.left * scale;
        const geneRight = geneLeft + gene.width * scale;
        const fillColor = gene.row.color || colors.get(gene.row.gene);
        const place = geneLanePlace(style, gene, centerY, height);
        drawGene(
          geneOutline(style.shape, geneLeft, geneRight, place.centerY, place.height, gene.strand),
          fillColor, style, Math.min(place.height, geneRight - geneLeft)
        );
        if (style.showLabels) drawGeneName(gene.row.gene, style, fillColor, geneLeft, geneRight, place.centerY, place.height, gene.strand);
      });
      if (style.showAxis) drawClusterAxis(cluster, left, scale, centerY + height / 2 + 1, metrics);
    });
    if (geneShowsScale(dataset)) drawScaleBar(trackLeft, scale, span);
  }

  return { drawGeneOrderDataset };
}
