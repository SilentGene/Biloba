import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../datasets/config.js";
import {
  createMsaRowLookup,
  msaColorScheme,
  msaColumnStats,
  msaConservationColor,
  msaConservationRows,
  msaDisplayRow,
  msaGapColor,
  msaMetrics,
  msaReferenceIds,
  msaShowsConsensus,
  msaShowsConservation,
  msaShowsRuler,
  msaWindow
} from "../../datasets/msa.js";
import { arrayMax, arrayMin } from "../../utils/numbers.js";

// Residues are written a row at a time, so they need a monospace font to line up with the cells.
// Ruler numbers and the consensus/conservation labels use the tree's label font.
const msaFontFamily = "Courier New, Courier, monospace";

// A multiple sequence alignment track (rectangular layout only): per tip one row of residue
// cells colored by the color scheme with the residues written over them, a position ruler above
// the tips and the consensus row and conservation graph below them.
//
// Cells of one color in one row become one compound path, and runs of equal cells one rectangle,
// so large alignments stay a manageable number of items.
export function createMsaDrawing({ addContent, isRectangular, leafGap, leaves, positions, rectDatasetStartX, rectPoint, scope, settings }) {
  const labelFontFamily = settings?.labelFont || "Arial";
  // Monospace fonts differ a little in width; scale the font so its characters are as wide as the
  // cells (measured once per font size).
  const fittedFontSizes = new Map();
  function fittedFontSize(fontSize, cellWidth) {
    const key = `${fontSize}|${cellWidth}`;
    if (fittedFontSizes.has(key)) return fittedFontSizes.get(key);
    const sample = new scope.PointText({ point: [0, 0], content: "M".repeat(50), fontFamily: msaFontFamily, fontSize });
    const advance = sample.bounds.width / 50;
    sample.remove();
    const fitted = advance > 0 ? fontSize * (cellWidth / advance) : fontSize;
    fittedFontSizes.set(key, fitted);
    return fitted;
  }

  // Rectangles of runs of equal colors along a row, one compound path per color.
  function drawColorRuns(colors, left, top, cellWidth, height, inset = 0) {
    const runsByColor = new Map();
    let runStart = 0;
    for (let index = 1; index <= colors.length; index += 1) {
      if (index < colors.length && colors[index] === colors[runStart]) continue;
      const color = colors[runStart];
      if (color) {
        if (!runsByColor.has(color)) runsByColor.set(color, []);
        runsByColor.get(color).push([runStart, index]);
      }
      runStart = index;
    }
    runsByColor.forEach((runs, color) => {
      const children = runs.map(([from, to]) => new scope.Path.Rectangle({
        from: [left + from * cellWidth + inset, top],
        to: [left + to * cellWidth - inset, top + height]
      }));
      addContent(new scope.CompoundPath({ children, fillColor: color, strokeColor: null }));
    });
  }

  function drawRowText(text, left, centerY, fontSize, fillColor = "#000000") {
    if (!text.trim() || fontSize < 3) return;
    addContent(new scope.PointText({
      point: [left, centerY + fontSize * 0.35],
      content: text,
      fontFamily: msaFontFamily,
      fontSize,
      fillColor,
      justification: "left"
    }));
  }

  function drawSideLabel(text, right, centerY, fontSize) {
    addContent(new scope.PointText({
      point: [right, centerY + fontSize * 0.35],
      content: text,
      fontFamily: labelFontFamily,
      fontSize,
      fillColor: "#000000",
      justification: "right"
    }));
  }

  function drawRuler(left, top, window, cellWidth, fontSize) {
    const width = (window.end - window.start) * cellWidth;
    const lineY = top;
    const ruler = new scope.CompoundPath({ strokeColor: "#000000", strokeWidth: 1, fillColor: null });
    ruler.addChild(new scope.Path.Line({ from: [left, lineY], to: [left + width, lineY] }));
    const labelSize = Math.max(6, Math.min(fontSize, 12));
    const digits = String(window.end).length;
    const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
    const step = steps.find((value) => value * cellWidth >= digits * labelSize * 0.6 + 6) || steps[steps.length - 1];
    for (let position = Math.ceil((window.start + 1) / step) * step; position <= window.end; position += step) {
      const x = left + (position - 1 - window.start + 0.5) * cellWidth;
      ruler.addChild(new scope.Path.Line({ from: [x, lineY], to: [x, lineY - labelSize * 0.45] }));
      addContent(new scope.PointText({
        point: [x, lineY - labelSize * 0.7],
        content: String(position),
        fontFamily: labelFontFamily,
        fontSize: labelSize,
        fillColor: "#000000",
        justification: "center"
      }));
    }
    addContent(ruler);
  }

  function drawMsaDataset(dataset, trackStart) {
    if (!isRectangular) return;
    const rows = dataset.rows || [];
    if (!rows.length) return;
    const window = msaWindow(dataset);
    const columns = window.end - window.start;
    if (columns <= 0) return;
    const general = dataset.config?.general || {};
    const highlightConfig = dataset.config?.highlight || {};
    const consensusConfig = dataset.config?.consensus || {};
    const { rowHeight, fontSize: nominalFontSize, cellWidth } = msaMetrics(dataset, leafGap);
    const fontSize = fittedFontSize(nominalFontSize, cellWidth);
    const showResidues = heatmapConfigBoolean(general, "show_residues", true);
    const inverseGaps = heatmapConfigBoolean(general, "inverse_gaps", false);
    const coloredDots = heatmapConfigBoolean(highlightConfig, "colored_dots", true);
    const highlight = String(heatmapConfigValue(highlightConfig, "highlight", "none") || "none").toLowerCase();
    const scheme = msaColorScheme(dataset);
    const stats = msaColumnStats(dataset);
    const consensus = stats.map((column) => column.consensus).join("");
    const referenceIds = msaReferenceIds(dataset);
    const referenceKeys = new Set(referenceIds.map((id) => id.toLowerCase()));
    const left = rectDatasetStartX + trackStart;
    const width = columns * cellWidth;
    const rowForLeaf = createMsaRowLookup(dataset);
    const markReferences = heatmapConfigBoolean(highlightConfig, "mark_references", false);
    const referenceFill = String(heatmapConfigValue(highlightConfig, "reference_fill", "#ff0000") || "");
    const referenceBorderColor = String(heatmapConfigValue(highlightConfig, "reference_border_color", "#ff0000") || "#ff0000");
    const referenceBorderWidth = Math.max(0, heatmapConfigNumber(highlightConfig, "reference_border_width", 1));

    // The tips shown, top to bottom, with their sequences.
    const shown = leaves
      .filter((leaf) => !leaf.collapsed && positions.has(leaf.id))
      .map((leaf) => ({ leaf, row: rowForLeaf(leaf), y: rectPoint(positions.get(leaf.id))[1] }))
      .filter((entry) => Number.isFinite(entry.y))
      .sort((a, b) => a.y - b.y);
    const ys = shown.map((entry) => entry.y);
    if (!ys.length) return;

    // With several references, each sequence is compared to the closest reference above it
    // (the first reference counts for the sequences above it too).
    const isReference = (row) => row && (referenceKeys.has(String(row.id).toLowerCase()) || referenceKeys.has(String(row.id).split(/\s+/)[0].toLowerCase()));
    const firstReference = shown.find((entry) => isReference(entry.row))?.row
      || rows.find((row) => isReference(row))
      || null;
    let reference = firstReference?.sequence || "";

    shown.forEach(({ row, y }) => {
      if (!row) return;
      if (isReference(row)) reference = row.sequence;
      const top = y - rowHeight / 2;
      const isMarked = markReferences && isReference(row);
      if (isMarked && referenceFill) {
        addContent(new scope.Path.Rectangle({ from: [left, top], to: [left + width, top + rowHeight], fillColor: referenceFill, opacity: 0.18 }));
      }
      const display = msaDisplayRow(dataset, row.sequence, window, { consensus, reference: highlight === "reference" ? reference : "" });
      const colors = new Array(columns);
      for (let index = 0; index < columns; index += 1) {
        const residue = row.sequence[window.start + index] || "-";
        if (display.gaps[index]) colors[index] = inverseGaps ? msaGapColor : null;
        else if (display.dotted[index] && !coloredDots) colors[index] = null;
        else colors[index] = scheme[residue.toUpperCase()] || null;
      }
      drawColorRuns(colors, left, top, cellWidth, rowHeight);
      if (inverseGaps) {
        // A white line through every run of gaps.
        const gapLines = [];
        let runStart = -1;
        for (let index = 0; index <= columns; index += 1) {
          const gap = index < columns && display.gaps[index];
          if (gap && runStart < 0) runStart = index;
          if (!gap && runStart >= 0) {
            gapLines.push(new scope.Path.Line({
              from: [left + runStart * cellWidth + Math.min(2, cellWidth / 4), y],
              to: [left + index * cellWidth - Math.min(2, cellWidth / 4), y]
            }));
            runStart = -1;
          }
        }
        if (gapLines.length) {
          addContent(new scope.CompoundPath({ children: gapLines, strokeColor: "#ffffff", strokeWidth: Math.max(1, rowHeight * 0.12), fillColor: null }));
        }
      }
      if (showResidues) drawRowText(display.text, left, y, fontSize);
      if (isMarked && referenceBorderWidth > 0) {
        addContent(new scope.Path.Rectangle({
          from: [left, top],
          to: [left + width, top + rowHeight],
          strokeColor: referenceBorderColor,
          strokeWidth: referenceBorderWidth,
          fillColor: null
        }));
      }
    });

    const firstY = arrayMin(ys);
    const lastY = arrayMax(ys);
    const labelSize = Math.max(6, Math.min(fontSize, 12));
    if (msaShowsRuler(dataset)) drawRuler(left, firstY - rowHeight / 2 - Math.max(3, rowHeight * 0.15), window, cellWidth, fontSize);

    let nextY = lastY + rowHeight;
    if (msaShowsConsensus(dataset)) {
      const centerY = nextY + rowHeight / 2;
      const threshold = Math.round(Math.min(100, Math.max(0, heatmapConfigNumber(consensusConfig, "consensus_threshold", 50))));
      const visible = consensus.slice(window.start, window.end);
      drawColorRuns([...visible].map((residue) => scheme[residue] || null), left, centerY - rowHeight / 2, cellWidth, rowHeight);
      if (showResidues) drawRowText(visible, left, centerY, fontSize);
      drawSideLabel(`Consensus (${threshold}%)`, left - 6, centerY, labelSize);
      nextY += rowHeight * 2;
    }

    if (msaShowsConservation(dataset)) {
      const graphHeight = rowHeight * msaConservationRows;
      const baseY = nextY + graphHeight;
      const colored = heatmapConfigBoolean(consensusConfig, "conservation_colors", false);
      const inset = cellWidth > 4 ? Math.min(1, cellWidth * 0.1) : 0;
      const barsByColor = new Map();
      for (let index = 0; index < columns; index += 1) {
        const fraction = stats[window.start + index]?.fraction || 0;
        if (fraction <= 0) continue;
        const color = msaConservationColor(fraction, colored);
        if (!barsByColor.has(color)) barsByColor.set(color, []);
        barsByColor.get(color).push(new scope.Path.Rectangle({
          from: [left + index * cellWidth + inset, baseY - fraction * graphHeight],
          to: [left + (index + 1) * cellWidth - inset, baseY]
        }));
      }
      barsByColor.forEach((children, color) => {
        addContent(new scope.CompoundPath({ children, fillColor: color, strokeColor: null }));
      });
      // The axis: 0, 50 and 100 % of the sequences share the column's most common residue.
      const axis = new scope.CompoundPath({ strokeColor: "#333333", strokeWidth: 1, fillColor: null });
      const axisX = left - 4;
      axis.addChild(new scope.Path.Line({ from: [axisX, baseY - graphHeight], to: [axisX, baseY] }));
      [0, 0.5, 1].forEach((fraction) => {
        const tickY = baseY - fraction * graphHeight;
        axis.addChild(new scope.Path.Line({ from: [axisX - 4, tickY], to: [axisX, tickY] }));
      });
      axis.addChild(new scope.Path.Line({ from: [left, baseY], to: [left + width, baseY] }));
      addContent(axis);
      drawSideLabel("Conservation", axisX - 8, baseY - graphHeight / 2, labelSize);
    }
  }

  return { drawMsaDataset };
}
