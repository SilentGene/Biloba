import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { describeDataset, datasetRootByType, isBilobaDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { datasetShownInLayout, datasetTrackPixelSpan } from "../src/datasets/tracks.js";
import {
  createMsaRowLookup,
  isNucleotideAlignment,
  msaColumnStats,
  msaDisplayRow,
  msaLegendEntries,
  msaMetrics,
  msaSchemeName,
  msaTrackWidth,
  msaUnmatchedRows,
  msaWindow,
  parseAlignedFasta
} from "../src/datasets/msa.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";

const example = `[[dataset.MSA]]
name = "Kinase domain"
color_scheme = "clustal"
start_position = 2
end_position = 9
references = ["B"]
custom_colors = { A = "#ff0000", C = "#00ff00" }
data = """
# comment lines are ignored
>A first sequence
MKV-LA
GHK
>B
MKVQLA GHR

>C
MRV-LS
--K
"""
`;

test("an [[dataset.MSA]] table opens as an alignment", () => {
  assert.equal(datasetRootByType.MSA, "MSA");
  assert.ok(isBilobaDataset(example));
  const info = describeDataset(example);
  assert.equal(info.type, "MSA");
  assert.equal(info.name, "Kinase domain");
  assert.equal(info.items, 3);
  assert.equal(info.alignmentLength, 9);
  assert.deepEqual(info.rows.map((row) => [row.id, row.sequence]), [
    ["A first sequence", "MKV-LAGHK"],
    ["B", "MKVQLAGHR"],
    ["C", "MRV-LS--K"]
  ]);
  assert.equal(info.rows[1].fileLine, 13);
  assert.equal(info.config.general.color_scheme, "clustal");
  assert.deepEqual(info.config.highlight.references, ["B"]);
  assert.deepEqual(info.config.general.custom_colors, { A: "#ff0000", C: "#00ff00" });
});

test("FASTA errors name the line and the sequence", () => {
  assert.throws(() => parseAlignedFasta(">a\nMKV\n>b\nMK", { firstLine: 10 }), /Line 12: sequence b has 2 positions, a has 3/);
  assert.throws(() => parseAlignedFasta(">a\nMKV\n>A\nMKV"), /sequence A is listed twice/);
  assert.throws(() => parseAlignedFasta("MKV\n>a\nMKV"), /residues before the first >name line/);
  assert.throws(() => parseAlignedFasta("# nothing"), /has no sequences/);
});

const consensusSequence = (dataset) => msaColumnStats(dataset).map((column) => column.consensus).join("");

test("consensus takes residues shared by at least the threshold", () => {
  const dataset = describeDataset(example);
  assert.equal(consensusSequence(dataset), "MKV-LAGHK");
  const strict = { ...dataset, config: { ...dataset.config, consensus: { consensus_threshold: 100 } } };
  assert.equal(consensusSequence(strict), "M-V-L----");
  const noGaps = { ...dataset, config: { ...dataset.config, consensus: { consensus_threshold: 100, ignore_gaps: true } } };
  assert.equal(consensusSequence(noGaps), "M-VQL-GH-");
  const stats = msaColumnStats(dataset);
  assert.equal(stats[0].fraction, 1);
  assert.equal(Number(stats[3].fraction.toFixed(3)), 0.333);
});

test("dotted highlights hide residues that differ from the consensus or the reference", () => {
  const dataset = describeDataset(example);
  const window = { start: 0, end: 9 };
  const consensus = consensusSequence(dataset);
  const withHighlight = (highlight, extra = {}) => ({ ...dataset, config: { ...dataset.config, highlight: { highlight, ...extra } } });
  assert.equal(msaDisplayRow(withHighlight("consensus"), "MRV-LS--K", window, { consensus }).text, "M.V-L.--K");
  assert.equal(msaDisplayRow(withHighlight("consensus", { highlight_disagreements: true }), "MRV-LS--K", window, { consensus }).text, ".R.-.S--.");
  const row = msaDisplayRow(withHighlight("reference"), "MKV-LAGHK", window, { reference: "MKVQLAGHR" });
  assert.equal(row.text, "MKV-LAGH.");
  assert.deepEqual(row.dotted.map(Number).join(""), "000000001");
  const inverted = { ...dataset, config: { ...dataset.config, general: { ...dataset.config.general, inverse_gaps: true } } };
  assert.equal(msaDisplayRow(inverted, "MRV-LS--K", window).text, "MRV LS  K");
});

test("the window, sizes and color scheme follow the settings", () => {
  const dataset = describeDataset(example);
  assert.deepEqual(msaWindow(dataset), { start: 1, end: 9 });
  const { rowHeight, cellWidth } = msaMetrics(dataset, 20);
  assert.equal(rowHeight, 20);
  assert.equal(Number(cellWidth.toFixed(6)), 9.6);
  assert.equal(Number(msaTrackWidth(dataset, 20).toFixed(6)), 76.8);
  assert.equal(Number(datasetTrackPixelSpan([dataset], 18, 20).toFixed(6)), 76.8);
  assert.equal(msaMetrics(dataset, 300).rowHeight, 40);
  const whole = { ...dataset, config: { ...dataset.config, general: { name: "x" } } };
  assert.deepEqual(msaWindow(whole), { start: 0, end: 9 });
  assert.equal(msaSchemeName(whole), "clustal");
  assert.equal(msaSchemeName({ ...whole, rows: [{ id: "x", sequence: "ACGT-TGCAN" }] }), "nucleotide");
  assert.ok(isNucleotideAlignment([{ sequence: "ACGU" }]));
  const custom = { ...dataset, config: { ...dataset.config, general: { ...dataset.config.general, color_scheme: "custom" } } };
  assert.deepEqual(msaLegendEntries(custom).map((entry) => entry.label), ["A", "C"]);
  assert.ok(datasetShownInLayout(dataset, "rectangular"));
  assert.ok(!datasetShownInLayout(dataset, "circular"));
  assert.ok(!datasetShownInLayout(dataset, "unrooted"));
  assert.ok(datasetShownInLayout({ type: "HEATMAP" }, "circular"));
});

test("sequences find tips by name, case or first word", () => {
  const dataset = describeDataset(example);
  const lookup = createMsaRowLookup(dataset);
  assert.equal(lookup({ id: "n-1", name: "a" })?.id, "A first sequence");
  assert.equal(lookup({ id: "n-2", name: "b" })?.id, "B");
  assert.equal(lookup({ id: "n-3", name: "D" }), null);
  assert.deepEqual(msaUnmatchedRows(dataset, [{ id: "n-1", name: "A" }, { id: "n-2", name: "c" }]).map((row) => row.id), ["B"]);
});

test("an alignment is written back as TOML with FASTA data and reads the same", () => {
  const dataset = { ...describeDataset(example), id: "x", sourceContent: null };
  const text = datasetEditableText(dataset, dataset.rows);
  assert.match(text, /^\[\[dataset\.MSA\]\]\nname = "Kinase domain"\n/);
  assert.match(text, /^custom_colors = \{ A = "#ff0000", C = "#00ff00" \}$/m);
  assert.match(text, /^references = \["B"\]$/m);
  assert.doesNotMatch(text, /^sep/m);
  assert.match(text, /^>A first sequence\nMKV-LAGHK\n>B\n/m);
  const again = describeDataset(text);
  assert.deepEqual(again.rows.map((row) => [row.id, row.sequence]), dataset.rows.map((row) => [row.id, row.sequence]));
  assert.deepEqual(again.config, dataset.config);
});

test("a project keeps every sequence of an alignment, matched or not", () => {
  const base = readProjectToml(fs.readFileSync(new URL("./support/project.toml", import.meta.url), "utf8"));
  const alignment = { ...describeDataset(example), id: "msa", enabled: false, sourceContent: null };
  const project = readProjectToml(projectToToml({ ...base, datasets: [...base.datasets, alignment] }));
  const read = project.datasets.find((dataset) => dataset.type === "MSA");
  assert.equal(read.rows.length, 3);
  assert.equal(read.enabled, false);
  assert.deepEqual(read.config.highlight.references, ["B"]);
});

test("the example alignment in docs opens", () => {
  const text = fs.readFileSync(new URL("../examples/datasets/biloba_msa.toml", import.meta.url), "utf8");
  const info = describeDataset(text);
  assert.equal(info.type, "MSA");
  assert.ok(info.items >= 2);
});
