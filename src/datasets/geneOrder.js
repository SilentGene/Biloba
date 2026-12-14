import { t } from "../i18nCore.js";
import { heatmapConfigBoolean, heatmapConfigNumber } from "./config.js";
import { readDatasetTable, splitDatasetRow } from "./table.js";

// Prodigal appends the ORF number to the complete first token of the contig header.
// Coordinates are 1-based and inclusive on both strands.
function readHeader(text) {
  const match = text
    .trim()
    .match(
      /^>?\s*(([^\s#>]+)_\d+)\s*#\s*(\d+)\s*#\s*(\d+)\s*#\s*([+-]?1)(?:\s*#.*)?$/,
    );
  if (!match) return null;
  const [, id, contig, lo, hi, strand] = match;
  const start = Number(lo),
    end = Number(hi);
  if (start < 1 || end < start || !Number.isSafeInteger(end)) return null;
  return { id, contig, start, end, strand: Number(strand) };
}

function copies(cell) {
  return cell.trim().split(/\s*[;；]\s*/);
}

// Read only FASTA headers. Identical short IDs from repeated contigs are ambiguous.
export async function prodigalIndex(file, index = new Map()) {
  let count = 0;
  const reader = file.stream().getReader(),
    decoder = new TextDecoder();
  let pending = "";
  function consume(line) {
    if (!line.trimStart().startsWith(">")) return;
    const gene = readHeader(line);
    if (!gene)
      throw Error(t("Invalid Prodigal header") + " · " + line.slice(0, 80));
    gene.source = file;
    count++;
    index.set(gene.id, index.has(gene.id) ? null : gene);
  }
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (pending + decoder.decode(value, { stream: !done })).split(
        /\r\n?|\n/,
      );
      pending = lines.pop();
      lines.forEach(consume);
      if (done) {
        consume(pending);
        break;
      }
    }
  } finally {
    await reader.cancel();
  }
  if (!count) throw Error(t("Invalid Prodigal header"));
  return index;
}

// Only used coordinates travel with a project. Sequence data and local paths stay out.
export function savedGeneIndex(coordinates = []) {
  const index = new Map();
  for (const line of coordinates) {
    const gene = readHeader(String(line).split(" ").join("#"));
    if (!gene || index.has(gene.id)) throw Error(t("Invalid Prodigal header"));
    index.set(gene.id, gene);
  }
  return index;
}
export function geneCoordinates(genes) {
  const unique = new Map();
  for (const g of genes)
    unique.set(g.id, [g.id, g.start, g.end, g.strand].join(" "));
  return [...unique.values()];
}
export function geneRows({ text, sep, firstLine }, rowError, index) {
  const { header, records } = readDatasetTable(text, sep, {
    section: "[[dataset.gene_order]]",
  });
  const first = text
    .split(/\r\n?|\n/)
    .find((s) => s.trim() && !s.trimStart().startsWith("#"));
  const columns = header.slice(1);
  if (
    header[0] !== "id" ||
    !columns.length ||
    splitDatasetRow(first, sep).length !== header.length ||
    new Set(header.map((s) => s.toLowerCase())).size !== header.length
  )
    throw Error(t("Start with id, then one unique column per gene."));
  const tips = new Set();
  const rows = records.map((record) => {
    const { cells, lineNumber, sourceLine } = record,
      fileLine = firstLine ? firstLine + lineNumber - 1 : 0;
    const id = cells[0];
    function fail(reason, detail = "") {
      throw rowError(
        "gene_order",
        { lineNumber, fileLine },
        [id, reason, detail].filter(Boolean).join(" · "),
      );
    }
    if (!id) fail(t("the id column is empty"));
    if (tips.has(id.toLowerCase())) fail(t("Missing or duplicate tip"));
    tips.add(id.toLowerCase());
    if (cells.slice(header.length).some(Boolean))
      fail(t("Check the column headers and order"));
    const genes = [],
      seen = new Set();
    const values = Object.fromEntries(
      columns.map((key, i) => [key, cells[i + 1] || ""]),
    );
    let contig;
    for (const [column, name] of columns.entries()) {
      const value = values[name];
      if (!value || value === "-") continue;
      for (const part of copies(value)) {
        const gene = index.get(part);
        if (!gene)
          fail(
            index.has(part) ? t("Duplicate gene ID") : t("Gene ID not found"),
            name + " · " + part.slice(0, 75),
          );
        if (
          contig != null &&
          (contig !== gene.contig || gene.source !== genes[0].source)
        )
          fail(
            t("Mixed contigs in one row"),
            name +
              " · " +
              (contig === gene.contig
                ? genes[0].source.name + " ≠ " + gene.source.name
                : contig + " ≠ " + gene.contig),
          );
        if (seen.has(gene.id))
          fail(t("Duplicate gene ID"), name + " · " + gene.id);
        seen.add(gene.id);
        contig = gene.contig;
        genes.push({ ...gene, column });
      }
    }
    genes.sort((a, b) => a.start - b.start || a.end - b.end);
    const origin = genes[0]?.start ?? 1;
    // Greedily assign overlapping features separate lanes, without moving any endpoints.
    const ends = [];
    let span = 0;
    for (const g of genes) {
      const i = ends.findIndex((end) => end < g.start);
      g.lane = i < 0 ? ends.length : i;
      ends[g.lane] = g.end;
      span = Math.max(span, g.end - origin + 1);
    }
    return {
      id,
      values,
      contig,
      genes,
      origin,
      span,
      lanes: ends.length,
      lineNumber,
      fileLine,
      sourceLine,
    };
  });

  return { columns, rows };
}

const colors = [
  "#d94432",
  "#3957a1",
  "#52b9ca",
  "#85bc74",
  "#bc5893",
  "#f5a623",
  "#7264ab",
  "#168579",
  "#97683b",
  "#7893a3",
];
export function geneColors(dataset) {
  const palette = dataset.config?.gene?.color_palette;
  return dataset.columns.map(
    (_, i) =>
      (Array.isArray(palette) && palette[i]) || colors[i % colors.length],
  );
}
export function geneStyle(dataset) {
  const c = dataset.config?.gene || {};
  return {
    shape: ["block", "swallowtail", "thin", "none"].includes(c.arrow_style)
      ? c.arrow_style
      : "block",
    width: Math.min(
      6000,
      Math.max(120, heatmapConfigNumber(c, "track_width", 380)),
    ),
    height: Math.min(
      0.95,
      Math.max(0.1, heatmapConfigNumber(c, "height_factor", 0.6)),
    ),
    stroke: Math.min(
      5,
      Math.max(0, heatmapConfigNumber(c, "border_width", 0.8)),
    ),
    axis: heatmapConfigBoolean(c, "show_axis", true),
    labels: heatmapConfigBoolean(c, "show_labels", false),
    legend: heatmapConfigBoolean(c, "show_legend", true),
  };
}
export function geneLegend(dataset) {
  const { width, legend, axis } = geneStyle(dataset);
  let x = 0,
    y = axis ? 37 : 9;
  const entries = [];
  if (legend)
    dataset.columns.forEach((name, i) => {
      const length = Array.from(name).reduce(
        (w, c) => w + (c.charCodeAt(0) > 127 ? 11 : 7.5),
        30,
      );
      if (x && x + length > width) {
        x = 0;
        y += 17;
      }
      entries.push({ name, x, y, i });
      x += length;
    });
  return { entries, bottom: y + (legend ? 12 : 0) };
}
export function geneTicks(span, width) {
  if (!span) return [];
  const rough = span / Math.max(2, Math.floor(width / 70));
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].find((f) => f * power >= rough) * power,
  );
  const ticks = [0];
  for (let x = step; x < span; x += step)
    if (
      ((span - x) * width) / span >=
      Math.min(20 + String(span).length * 7.5, width * 0.48)
    )
      ticks.push(x);
  ticks.push(span);
  return ticks;
}
