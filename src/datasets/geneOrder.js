import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "./config.js";
import { niceStep } from "./barAxis.js";
import { categoryPalettes, paletteColor } from "../utils/color.js";
import { arrayMax } from "../utils/numbers.js";

// Gene orders: the gene cluster of each tip as a row of arrows at their positions in the genome.
// Everything here is plain data, without the canvas; render/scene/geneOrder.js draws it.

export const geneShapes = ["arrow", "block_arrow", "swallowtail", "triangle", "rectangle"];

/** Settings a dataset does not give. */
export const geneOrderDefaults = {
  shape: "block_arrow",
  track_width: 400,
  height_factor: 0.6,
  border_width: 0.5,
  border_color: "#000000",
  midline_color: "#808080",
  midline_width: 1,
  axis_font_size: 7,
  label_font_size: 9,
  label_color: "#000000"
};

const strands = new Map([
  ["forward", 1], ["1", 1], ["+1", 1], ["+", 1],
  ["reverse", -1], ["-1", -1], ["-", -1]
]);

/** 1 (forward), -1 (reverse), or 0 when the text is neither. */
export function readGeneStrand(value) {
  return strands.get(String(value ?? "").trim().toLowerCase()) || 0;
}

/** 1, -1, or 0 when the text is neither. */
export function readGeneDirection(value) {
  const number = Number(String(value ?? "").trim() || NaN);
  return number === 1 || number === -1 ? number : 0;
}

/**
 * @typedef {object} GeneRow
 * @property {string} id The tip.
 * @property {string} gene
 * @property {number} start First base, never after `end`.
 * @property {number} end Last base.
 * @property {number} strand 1 or -1.
 * @property {number} [direction] 1 or -1: how the tip's whole cluster is drawn.
 * @property {string} [color]
 */

/** @type {WeakMap<object, string[]>} */
const namesByRows = new WeakMap();

/** The gene names of a dataset, in the order they first appear. */
export function geneNames(dataset) {
  const rows = dataset.rows || [];
  let names = namesByRows.get(rows);
  if (!names) {
    names = [...new Set(rows.map((row) => String(row.gene)))];
    namesByRows.set(rows, names);
  }
  return names;
}

function geneSettings(dataset) {
  return dataset.config?.gene || {};
}

/** The colors given by gene name (the gene_colors setting). */
export function namedGeneColors(dataset) {
  const colors = geneSettings(dataset).gene_colors;
  return colors && typeof colors === "object" && !Array.isArray(colors) ? colors : {};
}

/**
 * Every gene's color, by name: from gene_colors, else the palette in the order the genes appear. A
 * palette color that gene_colors already uses is passed over for one past the others, so no two
 * genes look the same by accident and the remaining genes keep their colors.
 * @returns {Map<string, string>}
 */
export function geneColorMap(dataset) {
  const named = namedGeneColors(dataset);
  const names = geneNames(dataset);
  const isNamed = (gene) => Object.hasOwn(named, gene) && Boolean(named[gene]);
  const taken = new Set(names.filter(isNamed).map((gene) => String(named[gene]).toLowerCase()));
  let spare = names.length;
  return new Map(names.map((gene, index) => {
    if (isNamed(gene)) return [gene, String(named[gene])];
    let color = paletteColor(categoryPalettes.preset, index);
    while (taken.has(color.toLowerCase())) color = paletteColor(categoryPalettes.preset, spare++);
    return [gene, color];
  }));
}

/** The color of one gene, as in `geneColorMap`. */
export function geneColor(dataset, gene) {
  return geneColorMap(dataset).get(gene);
}

/** The settings that decide how the genes look, with their defaults. */
export function geneStyle(dataset) {
  const gene = geneSettings(dataset);
  const line = dataset.config?.line || {};
  const axis = dataset.config?.axis || {};
  const label = dataset.config?.label || {};
  const defaults = geneOrderDefaults;
  const shape = String(heatmapConfigValue(gene, "shape", defaults.shape)).toLowerCase();
  return {
    shape: geneShapes.includes(shape) ? shape : defaults.shape,
    splitOverlaps: heatmapConfigBoolean(gene, "split_overlaps", false),
    heightFactor: Math.max(0.05, heatmapConfigNumber(gene, "height_factor", defaults.height_factor)),
    borderWidth: Math.max(0, heatmapConfigNumber(gene, "border_width", defaults.border_width)),
    borderColor: String(heatmapConfigValue(gene, "border_color", defaults.border_color) || defaults.border_color),
    showMidline: heatmapConfigBoolean(line, "show_midline", true),
    midlineColor: String(heatmapConfigValue(line, "midline_color", defaults.midline_color) || defaults.midline_color),
    midlineWidth: Math.max(0, heatmapConfigNumber(line, "midline_width", defaults.midline_width)),
    showAxis: heatmapConfigBoolean(axis, "show_axis", false),
    axisFontSize: Math.max(1, heatmapConfigNumber(axis, "axis_font_size", defaults.axis_font_size)),
    showLabels: heatmapConfigBoolean(label, "show_labels", true),
    labelFontSize: Math.max(1, heatmapConfigNumber(label, "label_font_size", defaults.label_font_size)),
    labelColor: String(heatmapConfigValue(label, "label_color", defaults.label_color) || defaults.label_color),
    labelColorAuto: heatmapConfigBoolean(label, "label_color_auto", true)
  };
}

export function geneTrackWidth(dataset) {
  return Math.max(20, heatmapConfigNumber(geneSettings(dataset), "track_width", geneOrderDefaults.track_width));
}

/** The gene the clusters are lined up by, or "" when none is set or no row has it. */
export function geneAnchor(dataset) {
  const anchor = String(heatmapConfigValue(geneSettings(dataset), "anchor", "") ?? "").trim();
  return anchor && geneNames(dataset).includes(anchor) ? anchor : "";
}

/**
 * @typedef {object} GeneCluster One tip's genes as they are drawn: turned round when `direction` is -1.
 * @property {string} id
 * @property {number} direction
 * @property {number} start First base of the cluster in the genome.
 * @property {number} end Last base.
 * @property {number} width In bases.
 * @property {number | null} anchorLeft Bases from the cluster's left end to its anchor gene, null without one.
 * @property {{ row: GeneRow, left: number, width: number, strand: number, lane: number, lanes: number }[]} genes From
 *   left to right. `lane` (0 is the top one) of `lanes`: where a gene goes when overlapping genes are separated.
 */

// Puts genes that share bases into lanes, in place. Only genes that overlap, directly or through
// others, share the row's height; a gene that overlaps none keeps all of it (one lane).
function assignLanes(genes) {
  let group = [];
  let laneEnds = [];
  let groupEnd = -Infinity;
  const closeGroup = () => group.forEach((gene) => { gene.lanes = laneEnds.length; });
  genes.forEach((gene) => {
    if (gene.left >= groupEnd) {
      closeGroup();
      group = [];
      laneEnds = [];
    }
    const free = laneEnds.findIndex((end) => end <= gene.left);
    gene.lane = free < 0 ? laneEnds.length : free;
    laneEnds[gene.lane] = gene.left + gene.width;
    groupEnd = Math.max(groupEnd, laneEnds[gene.lane]);
    group.push(gene);
  });
  closeGroup();
  return genes;
}

/** @type {WeakMap<object, { anchor: string, clusters: GeneCluster[] }>} */
const clustersByRows = new WeakMap();

/**
 * The cluster of each tip. A cluster is turned round when its direction is -1; without a
 * direction, when its anchor gene (the first one in the table) would point left.
 * @returns {GeneCluster[]}
 */
export function geneClusters(dataset) {
  const rows = dataset.rows || [];
  const anchor = geneAnchor(dataset);
  const cached = clustersByRows.get(rows);
  if (cached?.anchor === anchor) return cached.clusters;
  /** @type {Map<string, GeneRow[]>} */
  const rowsById = new Map();
  rows.forEach((row) => {
    const id = String(row.id);
    if (!rowsById.has(id)) rowsById.set(id, []);
    rowsById.get(id).push(row);
  });
  const clusters = [...rowsById].map(([id, genes]) => {
    const anchorRow = anchor ? genes.find((row) => row.gene === anchor) : null;
    const direction = genes.find((row) => row.direction)?.direction || anchorRow?.strand || 1;
    const start = genes.reduce((min, row) => Math.min(min, row.start), Infinity);
    const end = genes.reduce((max, row) => Math.max(max, row.end), -Infinity);
    const leftOf = (row) => (direction < 0 ? end - row.end : row.start - start);
    return {
      id,
      direction,
      start,
      end,
      width: end - start + 1,
      anchorLeft: anchorRow ? leftOf(anchorRow) : null,
      genes: assignLanes(genes
        .map((row) => ({ row, left: leftOf(row), width: row.end - row.start + 1, strand: row.strand * direction, lane: 0, lanes: 1 }))
        .sort((a, b) => a.left - b.left))
    };
  });
  clustersByRows.set(rows, { anchor, clusters });
  return clusters;
}

/**
 * Where clusters start in the track, all at one scale. Those with the anchor gene are lined up at
 * its left end; the others start at the left of the track.
 * @param {GeneCluster[]} clusters The clusters shown.
 * @returns {{ span: number, offsetOf: (cluster: GeneCluster) => number }} Both in bases; `span` fills the track.
 */
export function geneTrackLayout(clusters) {
  if (!clusters.length) return { span: 0, offsetOf: () => 0 };
  const anchorAt = arrayMax(clusters.map((cluster) => cluster.anchorLeft ?? 0));
  const offsetOf = (cluster) => (cluster.anchorLeft === null ? 0 : anchorAt - cluster.anchorLeft);
  return { span: arrayMax(clusters.map((cluster) => offsetOf(cluster) + cluster.width)), offsetOf };
}

// Small trees have their leaves far apart; genes that high would hide their shape.
const maxRowHeight = 40;

/** Heights of one tip's row, in pixels: the genes, and the axis under them. */
export function geneRowMetrics(style, leafGap) {
  const geneHeight = Math.min(leafGap, Math.min(leafGap, maxRowHeight) * style.heightFactor);
  if (!style.showAxis) return { geneHeight, geneShift: 0, axisFontSize: 0, tickLength: 0 };
  // The axis and its numbers stay inside the row: large numbers shrink, then the genes.
  const axisFontSize = Math.min(style.axisFontSize, leafGap * 0.4);
  const tickLength = Math.max(1.5, axisFontSize * 0.3);
  const axisHeight = 1 + tickLength + axisFontSize;
  const height = Math.max(leafGap * 0.05, Math.min(geneHeight, leafGap * 0.96 - axisHeight));
  return { geneHeight: height, geneShift: -axisHeight / 2, axisFontSize, tickLength };
}

/**
 * The middle and height of a gene in its row: the whole gene height, or its lane when overlapping
 * genes are separated.
 * @returns {{ centerY: number, height: number }}
 */
export function geneLanePlace(style, gene, centerY, height) {
  if (!style.splitOverlaps || gene.lanes < 2) return { centerY, height };
  const laneHeight = height / gene.lanes;
  return { centerY: centerY + (gene.lane - (gene.lanes - 1) / 2) * laneHeight, height: laneHeight * 0.92 };
}

/** A position or length without needless digits: 950, 12.5k, 1.204M. */
function shortNumber(value, unit) {
  return String(Number((value / unit).toFixed(6)));
}

/**
 * The ticks of one cluster's own axis at round genome positions; they count down when the cluster
 * is turned round. A cluster too short for two ticks gets its first and last base if they fit.
 * @param {GeneCluster} cluster
 * @param {number} length Its width in pixels.
 * @param {(text: string) => number} labelSpan Width of a tick's number, in pixels.
 * @returns {{ left: number, label: string }[]} `left`: bases from the cluster's left end.
 */
export function geneAxisTicks(cluster, length, labelSpan) {
  const kilo = cluster.end >= 10000;
  const label = (value) => (kilo ? `${shortNumber(value, 1000)}k` : shortNumber(value, 1));
  const leftOf = (value) => (cluster.direction < 0 ? cluster.end - value : value - cluster.start);
  const gap = 5;
  for (let count = 8; count >= 1; count -= 1) {
    const step = Math.max(1, Math.round(niceStep(cluster.width, count)));
    const ticks = [];
    for (let value = Math.ceil(cluster.start / step) * step; value <= cluster.end; value += step) {
      ticks.push({ left: leftOf(value), label: label(value) });
    }
    if (ticks.length < 2) break;
    const spacing = (step / cluster.width) * length;
    if (ticks.every((tick) => labelSpan(tick.label) + gap <= spacing)) return ticks.sort((a, b) => a.left - b.left);
  }
  const ends = [cluster.start, cluster.end].map((value) => ({ left: leftOf(value), label: label(value) }));
  const fits = (labelSpan(ends[0].label) + labelSpan(ends[1].label)) / 2 + gap <= length;
  return fits ? ends.sort((a, b) => a.left - b.left) : [];
}

export const geneScaleFontSize = 10;
const geneScaleGap = 8;

export function geneShowsScale(dataset) {
  return heatmapConfigBoolean(dataset.config?.axis || {}, "show_scale", true);
}

/**
 * The ticks of the scale bar shared by all rows, which runs along the whole track: round distances
 * from its left end, the last one with the unit. Where the numbers do not fit, only the last tick has one.
 * @param {number} span Bases across the track.
 * @param {number} length The track's width in pixels.
 * @param {(text: string) => number} labelSpan Width of a tick's label, in pixels.
 * @returns {{ left: number, label: string }[]} `left`: bases from the left end.
 */
export function geneScaleTicks(span, length, labelSpan) {
  if (!(span > 0)) return [];
  const [unit, name] = span >= 1e6 ? [1e6, "Mb"] : span >= 1000 ? [1000, "kb"] : [1, "bp"];
  const gap = 5;
  const ticksFor = (count) => {
    const step = Math.max(1, Math.round(niceStep(span, count)));
    const last = Math.floor(span / step);
    const ticks = Array.from({ length: last + 1 }, (_, index) => ({
      left: index * step,
      label: `${shortNumber(index * step, unit)}${index === last ? ` ${name}` : ""}`
    }));
    return { ticks, spacing: (step / span) * length };
  };
  for (let count = 8; count >= 2; count -= 1) {
    const { ticks, spacing } = ticksFor(count);
    if (ticks.length < 2) break;
    if (ticks.every((tick) => labelSpan(tick.label) + gap <= spacing)) return ticks;
  }
  const { ticks } = ticksFor(2);
  return ticks.map((tick, index) => (index === ticks.length - 1 ? tick : { ...tick, label: "" }));
}

/** Where the scale bar's line is, below the last tip. */
export function geneScaleOffset(leafGap) {
  return leafGap / 2 + geneScaleGap;
}

/** Room the scale bar takes below the last tip, in pixels. */
export function geneScaleExtent(dataset, leafGap) {
  return geneShowsScale(dataset) ? geneScaleOffset(leafGap) + 4 + geneScaleFontSize * 1.3 : 0;
}

/**
 * The outline of a gene between x = left and x = right, pointing right (strand 1) or left (-1).
 * A gene shorter than its arrow head is only the head. A rectangle shows no direction.
 * @returns {number[][]}
 */
export function geneOutline(shape, left, right, centerY, height, strand) {
  const [tail, tip] = strand < 0 ? [right, left] : [left, right];
  const half = height / 2;
  const width = right - left;
  if (shape === "triangle") return [[tail, centerY - half], [tip, centerY], [tail, centerY + half]];
  if (shape === "rectangle") return [[tail, centerY - half], [tip, centerY - half], [tip, centerY + half], [tail, centerY + half]];
  const pointing = strand < 0 ? -1 : 1;
  const head = geneHeadLength(shape, width, height);
  const neck = tip - pointing * head;
  if (shape === "arrow") {
    const shaft = half * geneShaftFactor;
    return [
      [tail, centerY - shaft], [neck, centerY - shaft], [neck, centerY - half], [tip, centerY],
      [neck, centerY + half], [neck, centerY + shaft], [tail, centerY + shaft]
    ];
  }
  const block = [[tail, centerY - half], [neck, centerY - half], [tip, centerY], [neck, centerY + half], [tail, centerY + half]];
  if (shape === "swallowtail") block.push([tail + pointing * head * geneNotchFactor, centerY]);
  return block;
}

const geneShaftFactor = 0.56;
// Depth of the swallowtail's notch, relative to its head.
const geneNotchFactor = 0.6;

function geneHeadLength(shape, width, height) {
  return Math.min(width, height * (shape === "arrow" ? 0.75 : 0.5));
}

/**
 * The room for a name inside a gene: its middle, width and the height the letters may take.
 * @returns {{ center: number, width: number, height: number }}
 */
export function geneLabelBox(shape, left, right, height, strand) {
  const width = right - left;
  if (shape === "triangle") {
    // The half of the triangle at its base, where it is at least half as high.
    const room = width / 2;
    return { center: strand < 0 ? right - room / 2 : left + room / 2, width: room, height: height / 2 };
  }
  if (shape === "rectangle") return { center: left + width / 2, width, height };
  const head = geneHeadLength(shape, width, height);
  if (shape === "swallowtail") {
    // Between the notch and the head, which are about as deep: the middle moves only a little.
    const notch = head * geneNotchFactor;
    const room = width - head * 0.6 - notch;
    return { center: strand < 0 ? right - notch - room / 2 : left + notch + room / 2, width: room, height };
  }
  // Letters may reach a little into the head.
  const room = width - head * 0.6;
  return {
    center: strand < 0 ? right - room / 2 : left + room / 2,
    width: room,
    height: shape === "arrow" ? height * geneShaftFactor : height
  };
}
