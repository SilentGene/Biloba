// Writes src/datasets/icsChart.js, the geological time scale the Time Tree section turns into a
// timescale dataset, from the International Commission on Stratigraphy's chart data:
//
//   node scripts/ics-chart.js path/to/chart.ttl
//
// chart.ttl is https://raw.githubusercontent.com/i-c-stratigraphy/chart/main/chart.ttl (RDF Turtle,
// CC BY 4.0, © International Commission on Stratigraphy). It is not kept in the repository; fetch
// the version you want and run this again. The script stops if a rank does not cover the time line
// without gaps or overlaps, so fix-ups (below) can be checked against a new chart.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = path.join(ROOT, "src/datasets/icsChart.js");

// Ranks in the chart (gts:rank) and their names here, coarsest first.
const ranks = [["Eon", "eon"], ["Era", "era"], ["Period", "period"], ["Epoch", "epoch"], ["Age", "age"]];

// Boundaries the chart gives differently from the intervals next to them, set to what those say.
// Each is checked: if a new chart already agrees, the script says the fix-up can go.
const fixUps = {
  // Ends where Pridoli (and its own last stage, Ludfordian) begins, not where Pridoli ends.
  Ludlow: { end: 422.7, was: { end: 419.62 } },
  // Begins with the Miocene and the Neogene, where the Chattian and Oligocene end.
  Aquitanian: { start: 23.04, was: { start: 23.03 } }
};

function englishLabel(block) {
  const labels = block.slice(block.indexOf("skos:prefLabel"));
  if (!block.includes("skos:prefLabel")) return null;
  const match = labels.match(/"([^"]*)"@en\s*[,;]/);
  return match ? match[1] : null;
}

// Lower/Middle/Upper series have no label in the chart (it writes them as Lower, Middle, Upper
// under their period): name them from their key, as LowerCretaceous → Lower Cretaceous.
const nameFromKey = (key) => key.match(/[A-Z][a-z]*|[0-9]+/g).join(" ");

function boundary(block, property) {
  const match = block.match(new RegExp(`time:${property}\\s*\\[[^\\]]*?gtsd:inMYA ([0-9.]+)`));
  return match ? Number(match[1]) : null;
}

export function readChart(text) {
  const scheme = text.match(/\ncs:\n[\s\S]*?\n\.\n/)?.[0] || "";
  const version = scheme.match(/owl:versionInfo "([^"]+)"/)?.[1];
  const modified = scheme.match(/dcterms:modified "([^"]+)"/)?.[1];
  const license = scheme.match(/schema:license <([^>]+)>/)?.[1];
  const citation = text.match(/dcterms:bibliographicCitation[\s\S]*?"(Cite: [^"]*)"@en/)?.[1];
  const copyright = text.match(/"(© International Commission on Stratigraphy[^"]*)"@en/)?.[1];
  if (!version || !license || !citation || !copyright) throw new Error("chart.ttl: version, license, citation or copyright not found");

  const intervals = [];
  for (const block of text.split(/\n\.\n/)) {
    const head = block.trim().match(/^gtsd:(\S+)\n\s+a skos:Concept ;/);
    if (!head) continue;
    const key = head[1];
    const rankText = block.match(/gts:rank\s+([^;]+);/)?.[1] || "";
    const keys = [...rankText.matchAll(/rank:(\w+)/g)].map((match) => match[1]);
    const name = englishLabel(block) || nameFromKey(key);
    const fix = fixUps[key] || {};
    const read = { start: boundary(block, "hasBeginning"), end: boundary(block, "hasEnd") };
    for (const side of ["start", "end"]) {
      if (fix[side] !== undefined && read[side] !== fix.was[side]) {
        throw new Error(`${key}: the chart now has ${side} ${read[side]}, not ${fix.was[side]}; check the fix-up`);
      }
    }
    intervals.push({
      key,
      ranks: keys,
      name,
      code: block.match(/skos:notation "([^"]*)"/)?.[1] || "",
      start: fix.start ?? read.start,
      end: fix.end ?? read.end,
      color: block.match(/schema:color "([^"]*)"/)?.[1]
    });
  }

  const byRank = {};
  for (const [chartRank, rank] of ranks) {
    const rows = intervals.filter((interval) => interval.ranks.includes(chartRank)).sort((a, b) => b.start - a.start);
    if (!rows.length) throw new Error(`chart.ttl: no ${chartRank}`);
    rows.forEach((row, index) => {
      if (row.start === null || row.end === null || !(row.start > row.end) || !/^#[0-9A-F]{6}$/i.test(row.color || "")) {
        throw new Error(`${row.key}: missing or bad start, end or color`);
      }
      const younger = rows[index + 1];
      if (younger && younger.start !== row.end) throw new Error(`${chartRank}: ${row.name} ends at ${row.end}, ${younger.name} begins at ${younger.start}`);
    });
    if (rows.at(-1).end !== 0) throw new Error(`${chartRank}: the youngest interval does not reach 0`);
    byRank[rank] = rows.map((row) => [row.name, row.code, row.start, row.end, row.color.toUpperCase()]);
  }
  return { version, modified, license, citation, copyright, byRank };
}

function moduleText(chart) {
  const lines = [
    "// The geological time scale: the International Chronostratigraphic Chart of the International",
    `// Commission on Stratigraphy (ICS), version ${chart.version} (${chart.modified}).`,
    `// ${chart.copyright}. Licensed under CC BY 4.0 (${chart.license}).`,
    `// ${chart.citation}`,
    "//",
    "// Generated by scripts/ics-chart.js from the chart's data (chart.ttl in",
    "// https://github.com/i-c-stratigraphy/chart); do not edit by hand. Changes from the data: the",
    "// unnamed Lower/Middle/Upper series are named after their period (Lower Cretaceous); Ludlow ends",
    "// at 422.7 Ma and the Aquitanian begins at 23.04 Ma, as the intervals next to them say (the data",
    "// has 419.62 and 23.03).",
    "",
    `export const icsChartVersion = ${JSON.stringify(chart.version)};`,
    "",
    "export const icsChartCredit = " + JSON.stringify(`International Chronostratigraphic Chart v${chart.version}, ${chart.copyright}, CC BY 4.0`) + ";",
    "",
    "// Ranks, coarsest first.",
    `export const icsRanks = ${JSON.stringify(ranks.map(([, rank]) => rank)).replace(/,/g, ", ")};`,
    "",
    "// Intervals of each rank, oldest first: [name, CGMW code, start (Ma), end (Ma), CGMW color].",
    "export const icsIntervals = {"
  ];
  for (const [, rank] of ranks) {
    lines.push(`  ${rank}: [`);
    const rows = chart.byRank[rank];
    rows.forEach((row, index) => lines.push(`    ${JSON.stringify(row).replace(/,/g, ", ")}${index < rows.length - 1 ? "," : ""}`));
    lines.push(`  ]${rank === ranks.at(-1)[1] ? "" : ","}`);
  }
  lines.push("};", "");
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = process.argv[2];
  if (!source) {
    console.error("usage: node scripts/ics-chart.js path/to/chart.ttl");
    process.exit(1);
  }
  const chart = readChart(readFileSync(source, "utf8"));
  writeFileSync(OUTPUT, moduleText(chart));
  const counts = Object.entries(chart.byRank).map(([rank, rows]) => `${rows.length} ${rank}s`).join(", ");
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}: ICS chart ${chart.version}, ${counts}`);
}
