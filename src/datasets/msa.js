// Multiple sequence alignments ([[dataset.MSA]]): the sequences of an aligned FASTA text, drawn as
// a block of colored residues beside the tips, with an optional consensus row and conservation
// graph below the tree and a position ruler above it.
import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "./config.js";
import { t } from "../i18nCore.js";

// Residue colors of the usual alignment color schemes (as in Jalview and ClustalX). Residues not
// listed have no background.
export const msaColorSchemes = {
  clustal: { A: "#80a0f0", R: "#f01505", N: "#00ff00", D: "#c048c0", C: "#f08080", Q: "#00ff00", E: "#c048c0", G: "#f09048", H: "#15a4a4", I: "#80a0f0", L: "#80a0f0", K: "#f01505", M: "#80a0f0", F: "#80a0f0", P: "#ffff00", S: "#00ff00", T: "#00ff00", W: "#80a0f0", Y: "#15a4a4", V: "#80a0f0" },
  zappo: { A: "#ffafaf", R: "#6464ff", N: "#00ff00", D: "#ff0000", C: "#ffff00", Q: "#00ff00", E: "#ff0000", G: "#ff00ff", H: "#6464ff", I: "#ffafaf", L: "#ffafaf", K: "#6464ff", M: "#ffafaf", F: "#ffc800", P: "#ff00ff", S: "#00ff00", T: "#00ff00", W: "#ffc800", Y: "#ffc800", V: "#ffafaf" },
  taylor: { A: "#ccff00", R: "#0000ff", N: "#cc00ff", D: "#ff0000", C: "#ffff00", Q: "#ff00cc", E: "#ff0066", G: "#ff9900", H: "#0066ff", I: "#66ff00", L: "#33ff00", K: "#6600ff", M: "#00ff00", F: "#00ff66", P: "#ffcc00", S: "#ff3300", T: "#ff6600", W: "#00ccff", Y: "#00ffcc", V: "#99ff00" },
  hydrophobicity: { A: "#ad0052", R: "#0000ff", N: "#0c00f3", D: "#0c00f3", C: "#c2003d", Q: "#0c00f3", E: "#0c00f3", G: "#6a0095", H: "#1500ea", I: "#ff0000", L: "#ea0015", K: "#0000ff", M: "#b0004f", F: "#cb0034", P: "#4600b9", S: "#5e00a1", T: "#61009e", W: "#5b00a4", Y: "#4f00b0", V: "#f60009", B: "#0c00f3", X: "#680097", Z: "#0c00f3" },
  helix: { A: "#e718e7", R: "#6f906f", N: "#1be41b", D: "#778877", C: "#23dc23", Q: "#926d92", E: "#ff00ff", G: "#00ff00", H: "#758a75", I: "#8a758a", L: "#ae51ae", K: "#a05fa0", M: "#ef10ef", F: "#986798", P: "#00ff00", S: "#36c936", T: "#47b847", W: "#8a758a", Y: "#21de21", V: "#857a85", B: "#49b649", X: "#758a75", Z: "#c936c9" },
  strand: { A: "#5858a7", R: "#6b6b94", N: "#64649b", D: "#2121de", C: "#9d9d62", Q: "#8c8c73", E: "#0000ff", G: "#4949b6", H: "#60609f", I: "#ecec13", L: "#b2b24d", K: "#4747b8", M: "#82827d", F: "#c2c23d", P: "#2323dc", S: "#4949b6", T: "#9d9d62", W: "#c0c03f", Y: "#d3d32c", V: "#ffff00", B: "#4343bc", X: "#797986", Z: "#4747b8" },
  turn: { A: "#2cd3d3", R: "#708f8f", N: "#ff0000", D: "#e81717", C: "#a85757", Q: "#3fc0c0", E: "#778888", G: "#ff0000", H: "#708f8f", I: "#00ffff", L: "#1ce3e3", K: "#7e8181", M: "#1ee1e1", F: "#1ee1e1", P: "#f60909", S: "#e11e1e", T: "#738c8c", W: "#738c8c", Y: "#9d6262", V: "#07f8f8", B: "#f30c0c", X: "#7c8383", Z: "#5ba4a4" },
  buried: { A: "#00a35c", R: "#00fc03", N: "#00eb14", D: "#00eb14", C: "#0000ff", Q: "#00f10e", E: "#00f10e", G: "#009d62", H: "#00d52a", I: "#0054ab", L: "#007b84", K: "#00ff00", M: "#009768", F: "#008778", P: "#00e01f", S: "#00d52a", T: "#00db24", W: "#00a857", Y: "#00e619", V: "#005fa0", B: "#00eb14", X: "#00b649", Z: "#00f10e" },
  nucleotide: { A: "#64f73f", C: "#ffb340", G: "#eb413c", T: "#3c88ee", U: "#3c88ee" }
};

export const msaColorSchemeNames = ["auto", "none", ...Object.keys(msaColorSchemes), "custom"];

export const msaHighlightTypes = ["none", "consensus", "reference"];

export const msaGapColor = "#222222";

// Longer alignments show only their first positions until end_position says otherwise: every
// residue is a drawn cell, and many thousands of columns make the tree slow to draw.
export const msaDefaultMaxColumns = 1000;

// Courier New (and most monospace fonts) advance 0.6 em per character.
export const msaCharacterWidth = 0.6;

export function isMsaGap(residue) {
  return residue === "-" || residue === "." || residue === " " || residue === "~";
}

/**
 * Reads aligned FASTA text: a line starting with > names a sequence, the lines after it up to
 * the next > are its residues (spaces are dropped). Lines starting with # and empty lines are
 * ignored. `firstLine` is the file line of the text's first line (0 when unknown), for errors.
 * @param {string} text
 * @param {{ firstLine?: number, section?: string }} [options]
 * @returns {{ id: string, sequence: string, lineNumber: number, fileLine: number }[]}
 */
export function parseAlignedFasta(text, { firstLine = 0, section = "[[dataset.MSA]]" } = {}) {
  const rows = [];
  const where = (lineNumber) => firstLine ? t("Line {line}", { line: firstLine + lineNumber - 1 }) : t("Line {line} of {section} data", { line: lineNumber, section });
  const lines = String(text ?? "").split(/\r\n|\r|\n/);
  let current = null;
  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    if (trimmed.startsWith(">")) {
      const id = trimmed.slice(1).trim();
      if (!id) throw new Error(t("{value}: a sequence name is missing after >", { value: where(lineNumber) }));
      current = { id, parts: [], lineNumber, fileLine: firstLine ? firstLine + lineNumber - 1 : 0 };
      rows.push(current);
      return;
    }
    if (!current) throw new Error(t("{value}: residues before the first >name line", { value: where(lineNumber) }));
    current.parts.push(trimmed.replace(/\s+/g, ""));
  });
  if (!rows.length) throw new Error(t("{section} data has no sequences (each starts with a >name line)", { section }));
  const seen = new Map();
  const result = rows.map(({ id, parts, lineNumber, fileLine }) => {
    const sequence = parts.join("");
    const key = id.toLowerCase();
    if (seen.has(key)) throw new Error(t("{value}: sequence {id} is listed twice", { value: where(lineNumber), id }));
    seen.set(key, true);
    if (!sequence) throw new Error(t("{value}: sequence {id} has no residues", { value: where(lineNumber), id }));
    return { id, sequence, lineNumber, fileLine };
  });
  const length = result[0].sequence.length;
  const uneven = result.find((row) => row.sequence.length !== length);
  if (uneven) {
    throw new Error(t("{value}: sequence {id} has {count} positions, {value2} has {count2}; aligned sequences must all be equally long", { value: where(uneven.lineNumber), id: uneven.id, count: uneven.sequence.length, value2: result[0].id, count2: length }));
  }
  return result;
}

/** The FASTA text of sequences, `width` residues per line. */
export function alignedFastaText(rows = [], width = 80) {
  return rows.map((row) => {
    const sequence = String(row.sequence || "");
    const lines = [];
    for (let start = 0; start < sequence.length; start += width) lines.push(sequence.slice(start, start + width));
    return [`>${row.id}`, ...lines].join("\n");
  }).join("\n");
}

export function msaAlignmentLength(dataset) {
  return dataset?.rows?.[0]?.sequence?.length || 0;
}

// Whether the sequences are nucleotides: almost all residues are A, C, G, T, U or N.
export function isNucleotideAlignment(rows = []) {
  let residues = 0;
  let nucleotides = 0;
  for (const row of rows) {
    const sequence = String(row.sequence || "");
    for (let index = 0; index < sequence.length && residues < 20000; index += 1) {
      const residue = sequence[index].toUpperCase();
      if (isMsaGap(residue)) continue;
      residues += 1;
      if ("ACGTUN".includes(residue)) nucleotides += 1;
    }
  }
  return residues > 0 && nucleotides / residues >= 0.9;
}

/** The scheme name in effect: "auto" is nucleotide for DNA/RNA and clustal otherwise. */
export function msaSchemeName(dataset) {
  const configured = String(heatmapConfigValue(dataset.config?.general || {}, "color_scheme", "auto") || "auto").trim().toLowerCase();
  if (configured === "auto") return isNucleotideAlignment(dataset.rows) ? "nucleotide" : "clustal";
  return msaColorSchemeNames.includes(configured) ? configured : "clustal";
}

/** Residue (upper case) → color of the dataset's color scheme. */
export function msaColorScheme(dataset) {
  const name = msaSchemeName(dataset);
  if (name === "none") return {};
  if (name === "custom") {
    const custom = dataset.config?.general?.custom_colors;
    if (!custom || typeof custom !== "object" || Array.isArray(custom)) return {};
    return Object.fromEntries(Object.entries(custom)
      .filter(([residue, color]) => residue && typeof color === "string" && color.trim())
      .map(([residue, color]) => [residue.toUpperCase(), color.trim()]));
  }
  return msaColorSchemes[name] || {};
}

/** The positions shown, 0-based from `start` (inclusive) to `end` (exclusive). */
export function msaWindow(dataset) {
  const length = msaAlignmentLength(dataset);
  const general = dataset.config?.general || {};
  const start = Math.min(Math.max(1, Math.round(heatmapConfigNumber(general, "start_position", 1))), Math.max(length, 1));
  const configuredEnd = Math.round(heatmapConfigNumber(general, "end_position", 0));
  const end = configuredEnd > 0
    ? Math.min(Math.max(configuredEnd, start), length)
    : Math.min(length, start - 1 + msaDefaultMaxColumns);
  return { start: start - 1, end: Math.max(end, start - 1) };
}

/**
 * Sizes of one alignment row: the row height follows the tip spacing (at most 40 px), the font
 * fills most of it, and a column is one monospace character wide.
 */
export function msaMetrics(dataset, leafGap) {
  const general = dataset.config?.general || {};
  const sizeFactor = Math.min(4, Math.max(0.1, heatmapConfigNumber(general, "size_factor", 1)));
  const rowHeight = Math.max(1, Math.min(Number(leafGap) || 18, 40));
  const fontSize = Math.max(1, rowHeight * 0.8 * sizeFactor);
  return { rowHeight, fontSize, cellWidth: fontSize * msaCharacterWidth };
}

export function msaTrackWidth(dataset, leafGap) {
  const { start, end } = msaWindow(dataset);
  return Math.max(end - start, 1) * msaMetrics(dataset, leafGap).cellWidth;
}

export function msaShowsConsensus(dataset) {
  return heatmapConfigBoolean(dataset.config?.consensus || {}, "show_consensus", true);
}

export function msaShowsConservation(dataset) {
  return heatmapConfigBoolean(dataset.config?.consensus || {}, "show_conservation", true);
}

export function msaShowsRuler(dataset) {
  return heatmapConfigBoolean(dataset.config?.general || {}, "show_ruler", true);
}

// Height of the conservation graph, in rows.
export const msaConservationRows = 4;

/** How far the rows drawn above and below the tips reach past the first and last tip. */
export function msaExtraExtent(dataset, leafGap) {
  const { rowHeight, fontSize } = msaMetrics(dataset, leafGap);
  const top = msaShowsRuler(dataset) ? rowHeight * 0.5 + fontSize * 1.8 : 0;
  let bottom = 0;
  if (msaShowsConsensus(dataset)) bottom = rowHeight * 2;
  if (msaShowsConservation(dataset)) bottom = (bottom || rowHeight) + rowHeight * (msaConservationRows + 1);
  return { top, bottom };
}

const residueOrder = "ACDEFGHIKLMNPQRSTVWYBJOUXZ";

const statsCache = new WeakMap();

/**
 * Per position of the whole alignment: the most common residue, its share (`fraction`, of all
 * sequences, or of those without a gap there when gaps are ignored) and the consensus residue
 * (`consensus`: the most common residue when its share reaches the threshold, else "-").
 * Every sequence of the dataset counts, matched to a tip or not.
 */
export function msaColumnStats(dataset) {
  const rows = dataset.rows || [];
  const consensusConfig = dataset.config?.consensus || {};
  const threshold = Math.min(100, Math.max(0, heatmapConfigNumber(consensusConfig, "consensus_threshold", 50))) / 100;
  const ignoreGaps = heatmapConfigBoolean(consensusConfig, "ignore_gaps", false);
  const key = `${threshold}|${ignoreGaps}`;
  const cached = statsCache.get(rows);
  if (cached?.key === key) return cached.stats;
  const length = msaAlignmentLength(dataset);
  const stats = [];
  for (let position = 0; position < length; position += 1) {
    const counts = new Map();
    let gaps = 0;
    for (const row of rows) {
      const residue = String(row.sequence[position] || "-").toUpperCase();
      if (isMsaGap(residue)) gaps += 1;
      else counts.set(residue, (counts.get(residue) || 0) + 1);
    }
    let top = "";
    let topCount = 0;
    for (const [residue, count] of counts) {
      if (count > topCount || (count === topCount && residueOrder.indexOf(residue) < residueOrder.indexOf(top))) {
        top = residue;
        topCount = count;
      }
    }
    const total = ignoreGaps ? rows.length - gaps : rows.length;
    const fraction = total > 0 ? topCount / total : 0;
    stats.push({
      top,
      fraction,
      gapFraction: rows.length ? gaps / rows.length : 0,
      consensus: top && fraction >= threshold && fraction > 0 ? top : "-"
    });
  }
  statsCache.set(rows, { key, stats });
  return stats;
}

export function msaConsensusSequence(dataset) {
  return msaColumnStats(dataset).map((column) => column.consensus).join("");
}

/** The conservation bar color: green above 95 %, orange above 30 %, red below. */
export function msaConservationColor(fraction, colored) {
  if (!colored) return "#aaaaaa";
  if (fraction > 0.95) return "#55b555";
  if (fraction > 0.3) return "#ff8c00";
  return "#e03131";
}

/** The reference sequence names (references = ["a", "b"] or one name as text). */
export function msaReferenceIds(dataset) {
  const value = dataset.config?.highlight?.references;
  const list = Array.isArray(value) ? value : value === undefined || value === null || value === "" ? [] : [value];
  return list.map((item) => String(item ?? "").trim()).filter(Boolean);
}

/** Finds the sequence of a tip: by its name or id, then by the first word of the sequence name. */
export function createMsaRowLookup(dataset) {
  const exact = new Map();
  const loose = new Map();
  (dataset.rows || []).forEach((row) => {
    const id = String(row.id);
    exact.set(id, row);
    if (!loose.has(id.toLowerCase())) loose.set(id.toLowerCase(), row);
    const firstWord = id.split(/\s+/)[0].toLowerCase();
    if (!loose.has(firstWord)) loose.set(firstWord, row);
  });
  return (leaf) => exact.get(leaf.name) || exact.get(leaf.id)
    || (leaf.name ? loose.get(String(leaf.name).toLowerCase()) : null)
    || loose.get(String(leaf.id).toLowerCase())
    || null;
}

/**
 * What one row shows in the window: its characters (dots where highlighting hides a residue,
 * spaces for gaps when gaps are inverted) and, per position, whether it is a gap or dotted.
 * `reference` is the sequence compared against for "reference" highlighting.
 */
export function msaDisplayRow(dataset, sequence, { start, end }, { consensus = "", reference = "" } = {}) {
  const general = dataset.config?.general || {};
  const highlightConfig = dataset.config?.highlight || {};
  const highlight = String(heatmapConfigValue(highlightConfig, "highlight", "none") || "none").toLowerCase();
  const disagreements = heatmapConfigBoolean(highlightConfig, "highlight_disagreements", false);
  const inverseGaps = heatmapConfigBoolean(general, "inverse_gaps", false);
  const compareTo = highlight === "consensus" ? consensus : highlight === "reference" ? reference : "";
  const characters = [];
  const gaps = [];
  const dotted = [];
  for (let position = start; position < end; position += 1) {
    const residue = sequence[position] || "-";
    const gap = isMsaGap(residue);
    let shown = residue;
    let dot = false;
    if (compareTo && !gap) {
      const same = residue.toUpperCase() === String(compareTo[position] || "").toUpperCase();
      // By default residues that differ become dots; highlight_disagreements dots the ones that agree.
      if (disagreements ? same : !same) {
        shown = ".";
        dot = true;
      }
    }
    if (gap && inverseGaps) shown = " ";
    characters.push(shown);
    gaps.push(gap);
    dotted.push(dot);
  }
  return { text: characters.join(""), gaps, dotted };
}

/** The sequences that no tip of the tree finds. */
export function msaUnmatchedRows(dataset, leaves = []) {
  const rowForLeaf = createMsaRowLookup(dataset);
  const matched = new Set(leaves.map(rowForLeaf).filter(Boolean));
  return (dataset.rows || []).filter((row) => !matched.has(row));
}

/** Legend entries of the color scheme: residues of one color share an entry ("A I L M"). */
export function msaLegendEntries(dataset) {
  const byColor = new Map();
  Object.entries(msaColorScheme(dataset)).forEach(([residue, color]) => {
    const key = String(color).toLowerCase();
    if (!byColor.has(key)) byColor.set(key, { color, residues: [] });
    byColor.get(key).residues.push(residue);
  });
  return [...byColor.values()].map(({ color, residues }) => ({ label: residues.join(" "), fillColor: color, shape: "square" }));
}
