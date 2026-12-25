import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import { sheetCellIssue } from "../src/datasets/columnSchema.js";
import { datasetShownInLayout, datasetTrackPixelSpan } from "../src/datasets/tracks.js";
import {
  geneAnchor, geneAxisTicks, geneClusters, geneColor, geneLabelBox, geneLanePlace, geneOutline, geneRowMetrics, geneScaleTicks, geneStyle, geneTrackLayout
} from "../src/datasets/geneOrder.js";
import { inferLegendFromDataset } from "../src/model/legends.js";
import { createGeneOrderDrawing } from "../src/render/scene/geneOrder.js";
import { categoryPalettes } from "../src/utils/color.js";

const header = "id\tgene\tstart\tend\tstrand\tdirection\tcolor";

function text(rows, settings = "") {
  return `[[dataset.gene_order]]\nname = "Genes"\n${settings}\nsep = "\\t"\ndata = """\n${header}\n${rows.map((row) => row.join("\t")).join("\n")}\n"""\n`;
}

const dataset = (rows, settings) => describeDataset(text(rows, settings));
const cluster = (info, id) => geneClusters(info).find((item) => item.id === id);
const drawn = (item) => item.genes.map(({ row, left, width, strand }) => [row.gene, left, width, strand]);

test("strand takes words, numbers and signs; anything else names its line", () => {
  const spellings = ["forward", "Reverse", "1", "-1", "+", "-"];
  const info = dataset(spellings.map((strand, index) => [`T${index}`, "g", 1, 9, strand]));
  assert.deepEqual(info.rows.map((row) => row.strand), [1, -1, 1, -1, 1, -1]);
  assert.throws(() => dataset([["T1", "g", 1, 9, "up"]]), /Line 7: strand "up" for T1 must be one of forward, reverse/);
  assert.throws(() => dataset([["T1", "g", 1, 9, ""]]), /strand/);
  assert.throws(() => dataset([["T1", "", 1, 9, "1"]]), /the gene of T1 is empty/);
  assert.throws(() => dataset([["T1", "g", "x", 9, "1"]]), /start "x" for T1 must be a number/);
  assert.throws(() => dataset([["T1", "g", 1, 9, "1", "2"]]), /direction "2" for T1 must be one of 1, -1/);
});

test("start and end may be in either order", () => {
  const [row] = dataset([["T1", "g", 900, 100, "forward"]]).rows;
  assert.deepEqual([row.start, row.end, row.strand], [100, 900, 1]);
});

test("a cluster has one direction, given on any of its rows", () => {
  const info = dataset([["T1", "a", 1, 10, "1"], ["T1", "b", 21, 40, "-1", "-1"], ["T2", "a", 1, 10, "1", "1"]]);
  assert.equal(cluster(info, "T1").direction, -1);
  assert.throws(() => dataset([["T1", "a", 1, 10, "1", "1"], ["T1", "b", 21, 40, "1", "-1"]]), /Line 8: direction "-1" for T1 differs/);
});

test("direction -1 mirrors positions and strands", () => {
  const info = dataset([["T1", "a", 101, 110, "1", "-1"], ["T1", "b", 121, 140, "-1"]]);
  assert.deepEqual(drawn(cluster(info, "T1")), [["b", 0, 20, 1], ["a", 30, 10, -1]]);
  const kept = dataset([["T1", "a", 101, 110, "1"], ["T1", "b", 121, 140, "-1"]]);
  assert.deepEqual(drawn(cluster(kept, "T1")), [["a", 0, 10, 1], ["b", 20, 20, -1]]);
});

test("the anchor turns clusters without a direction and lines them up", () => {
  const info = dataset([
    ["T1", "x", 1, 50, "1"], ["T1", "a", 101, 200, "1"],
    ["T2", "a", 1001, 1100, "-1"], ["T2", "x", 1301, 1350, "-1"],
    ["T3", "a", 1, 100, "-1", "1"],
    ["T4", "x", 1, 700, "-1"]
  ], 'anchor = "a"');
  assert.equal(geneAnchor(info), "a");
  assert.deepEqual(geneClusters(info).map((item) => item.direction), [1, -1, 1, 1]);
  assert.deepEqual(geneClusters(info).map((item) => item.anchorLeft), [100, 250, 0, null]);
  const { span, offsetOf } = geneTrackLayout(geneClusters(info));
  // The anchors share one place; T4 has none and starts at the left.
  assert.deepEqual(geneClusters(info).slice(0, 3).map((item) => offsetOf(item) + item.anchorLeft), [250, 250, 250]);
  assert.equal(offsetOf(cluster(info, "T4")), 0);
  assert.equal(span, 700);
});

test("the first copy of the anchor counts; an anchor no row has is ignored", () => {
  const rows = [["T1", "a", 101, 200, "-1"], ["T1", "a", 1, 50, "1"]];
  assert.equal(cluster(dataset(rows, 'anchor = "a"'), "T1").direction, -1);
  const unknown = dataset(rows, 'anchor = "zzz"');
  assert.equal(geneAnchor(unknown), "");
  assert.deepEqual([cluster(unknown, "T1").direction, cluster(unknown, "T1").anchorLeft], [1, null]);
});

test("changing the anchor of the same rows gives new clusters", () => {
  const info = dataset([["T1", "a", 1, 50, "-1"], ["T1", "b", 101, 200, "1"]], 'anchor = "a"');
  assert.equal(geneClusters(info)[0].direction, -1);
  assert.equal(geneClusters({ ...info, config: { ...info.config, gene: { anchor: "b" } } })[0].direction, 1);
});

test("colors: gene_colors, else the palette in order of appearance; any number of genes", () => {
  const info = dataset([["T1", "a", 1, 5, "1"], ["T1", "b", 6, 9, "1", "", "#123456"], ["T1", "c", 10, 19, "1"]], 'gene_colors = { b = "#abcdef" }');
  assert.deepEqual(["a", "b", "c"].map((gene) => geneColor(info, gene)), [categoryPalettes.preset[0], "#abcdef", categoryPalettes.preset[2]]);
  assert.equal(info.rows[1].color, "#123456");

  // A palette color given to one gene is not used for another; the other genes keep theirs.
  const plain = dataset([["T1", "a", 1, 5, "1"], ["T1", "b", 6, 9, "1"], ["T1", "c", 10, 19, "1"]], `gene_colors = { a = "${categoryPalettes.preset[1]}" }`);
  assert.deepEqual(["b", "c"].map((gene) => geneColor(plain, gene)), [categoryPalettes.preset[3], categoryPalettes.preset[2]]);

  const many = dataset(Array.from({ length: 30 }, (_, index) => ["T1", `g${index}`, index * 10 + 1, index * 10 + 9, "1"]));
  const legend = inferLegendFromDataset(many);
  assert.equal(legend.entries.length, 30);
  assert.equal(new Set(legend.entries.map((entry) => entry.fillColor)).size, 30);
});

test("the example is written back with the same rows and settings", () => {
  const info = describeDataset(readFileSync(new URL("../examples/datasets/biloba_gene_order.toml", import.meta.url), "utf8"));
  const again = describeDataset(datasetEditableText({ ...info, sourceContent: null }));
  const plain = (rows) => rows.map(({ id, gene, start, end, strand, direction, color }) => ({ id, gene, start, end, strand, direction, color }));
  assert.deepEqual(plain(again.rows), plain(info.rows));
  assert.deepEqual(again.config, info.config);
});

test("axis ticks are genome positions, counting down in a turned cluster", () => {
  const span = (label) => label.length * 4;
  const [forward] = geneClusters(dataset([["T1", "a", 100, 4100, "1"]]));
  const ticks = geneAxisTicks(forward, 200, span);
  assert.ok(ticks.length >= 3);
  ticks.forEach((tick) => assert.equal(tick.left, Number(tick.label) - 100));
  const [turned] = geneClusters(dataset([["T1", "a", 20100, 24100, "1", "-1"]]));
  const down = geneAxisTicks(turned, 200, span);
  assert.ok(Number.parseFloat(down[0].label) > Number.parseFloat(down.at(-1).label));
  assert.match(down[0].label, /k$/);
  assert.deepEqual(geneAxisTicks(forward, 3, span), []);
});

test("genes and their axis stay inside the row", () => {
  const style = geneStyle(dataset([["T1", "a", 1, 9, "1"]], "show_axis = true\nheight_factor = 1"));
  for (const gap of [8, 18, 60]) {
    const { geneHeight, geneShift, axisFontSize, tickLength } = geneRowMetrics(style, gap);
    assert.ok(geneHeight > 0);
    assert.ok(geneShift + geneHeight / 2 + 1 + tickLength + axisFontSize <= gap / 2 + 1e-9, String(gap));
  }
});

test("genes stay slim where the leaves are far apart", () => {
  const style = geneStyle(dataset([["T1", "a", 1, 9, "1"]]));
  assert.equal(geneRowMetrics(style, 20).geneHeight, 12);
  assert.equal(geneRowMetrics(style, 118).geneHeight, 24);
  assert.equal(geneRowMetrics({ ...style, heightFactor: 9 }, 118).geneHeight, 118);
});

test("outlines point the way the gene is read and stay between its ends", () => {
  for (const shape of ["arrow", "block_arrow", "swallowtail", "triangle"]) {
    for (const [left, right] of [[0, 100], [0, 2]]) {
      const forward = geneOutline(shape, left, right, 0, 10, 1);
      const reverse = geneOutline(shape, left, right, 0, 10, -1);
      assert.ok(forward.some(([x, y]) => x === right && y === 0), shape);
      assert.ok(reverse.some(([x, y]) => x === left && y === 0), shape);
      [...forward, ...reverse].forEach(([x, y]) => assert.ok(x >= left && x <= right && Math.abs(y) <= 5, shape));
    }
  }
});

test("the scale bar has round ticks along the whole track", () => {
  const labelSpan = (label) => label.length * 6;
  const labels = (span, length) => geneScaleTicks(span, length, labelSpan).map((tick) => tick.label);
  assert.deepEqual(labels(5200, 420), ["0", "1", "2", "3", "4", "5 kb"]);
  assert.deepEqual(labels(900, 420), ["0", "200", "400", "600", "800 bp"]);
  assert.deepEqual(labels(2.4e6, 420), ["0", "0.5", "1", "1.5", "2 Mb"]);
  for (const span of [1, 7, 999, 1000, 5200, 48000, 3.3e6]) {
    for (const length of [20, 60, 420, 2000]) {
      const ticks = geneScaleTicks(span, length, labelSpan);
      assert.equal(ticks[0].left, 0);
      assert.ok(ticks.at(-1).left <= span && ticks.at(-1).left >= span / 2, `${span} over ${length}`);
      assert.match(ticks.at(-1).label, /^[\d.]+ (bp|kb|Mb)$/);
    }
  }
  // Too narrow for every number: only the last tick keeps its label.
  assert.deepEqual(labels(5200, 20), ["", "5 kb"]);
  assert.deepEqual(geneScaleTicks(0, 420, labelSpan), []);
});

test("drawn only in the rectangular layout, as wide as track_width", () => {
  const info = dataset([["T1", "a", 1, 9, "1"]], "track_width = 250");
  assert.equal(datasetShownInLayout(info, "rectangular"), true);
  assert.equal(datasetShownInLayout(info, "circular"), false);
  assert.equal(datasetTrackPixelSpan([info], 30, 18), 250);
});

test("show_labels decides whether the gene names are written", () => {
  const namesDrawn = (settings) => {
    const names = [];
    const info = dataset([["T1", "nifH", 1, 900, "1"], ["T1", "nifD", 1000, 1900, "1"]], settings);
    createGeneOrderDrawing({
      addContent() {}, drawLine() {}, drawText: (name) => names.push(name),
      heatmapRowForLeaf: (leaf, rows) => rows.get(leaf.id),
      leafHeatmapRowMap: ({ rows }) => new Map(rows.map((row) => [row.id, row])),
      isRectangular: true, leafGap: 20, leaves: [{ id: "T1" }], positions: new Map([["T1", {}]]),
      rectDatasetStartX: 0, rectPoint: () => [0, 0], rowsBottom: 0, settings: { labelFont: "Arial" },
      scope: { Path: class {}, PointText: class { bounds = { width: 200 }; } }
    }).drawGeneOrderDataset(info, 0);
    return names;
  };
  assert.deepEqual(namesDrawn("show_scale = false"), ["nifH", "nifD"]);
  assert.deepEqual(namesDrawn("show_scale = false\nshow_labels = false"), []);
});

test("the table editor checks gene order cells as the parser does", () => {
  assert.equal(sheetCellIssue("gene_order", "strand", "-1", "T1"), null);
  assert.equal(sheetCellIssue("gene_order", "strand", "up", "T1").level, "error");
  assert.match(sheetCellIssue("gene_order", "gene", "", "T1").message, /gene of T1 is empty/);
  assert.equal(sheetCellIssue("gene_order", "direction", "", "T1"), null);
});

test("a rectangle looks the same on both strands; a swallowtail has a notch at its tail", () => {
  const sorted = (points) => points.map(String).sort();
  assert.deepEqual(sorted(geneOutline("rectangle", 0, 50, 0, 10, 1)), sorted(geneOutline("rectangle", 0, 50, 0, 10, -1)));
  assert.deepEqual(geneLabelBox("rectangle", 0, 50, 10, -1), { center: 25, width: 50, height: 10 });
  assert.deepEqual(geneOutline("swallowtail", 0, 50, 0, 10, 1).at(-1), [3, 0]);
  assert.deepEqual(geneOutline("swallowtail", 0, 50, 0, 10, -1).at(-1), [47, 0]);
  assert.equal(geneStyle(dataset([["T1", "a", 1, 9, "1"]], 'shape = "swallowtail"')).shape, "swallowtail");
  assert.equal(geneStyle(dataset([["T1", "a", 1, 9, "1"]], 'shape = "rectangle"')).shape, "rectangle");
});

test("only genes that overlap get lanes, also in a turned cluster", () => {
  const rows = [["T1", "a", 1, 100, "1"], ["T1", "b", 97, 200, "1"], ["T1", "c", 150, 300, "-1"], ["T1", "d", 301, 400, "1"], ["T1", "e", 500, 600, "1"], ["T1", "f", 510, 520, "1"], ["T1", "g", 515, 530, "1"]];
  const lanes = (info) => Object.fromEntries(cluster(info, "T1").genes.map((gene) => [gene.row.gene, [gene.lane, gene.lanes]]));
  assert.deepEqual(lanes(dataset(rows)), { a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1], e: [0, 3], f: [1, 3], g: [2, 3] });
  const turned = lanes(dataset([[...rows[0], "-1"], ...rows.slice(1)]));
  assert.deepEqual(turned.d, [0, 1]);
  assert.notEqual(turned.a[0], turned.b[0]);
  assert.notEqual(turned.b[0], turned.c[0]);
});

test("split_overlaps draws overlapping genes above each other inside the row", () => {
  const rows = [["T1", "a", 1, 100, "1"], ["T1", "b", 50, 200, "1"], ["T1", "c", 201, 300, "1"]];
  const places = (settings) => {
    const info = dataset(rows, settings);
    return cluster(info, "T1").genes.map((gene) => geneLanePlace(geneStyle(info), gene, 100, 20));
  };
  assert.deepEqual(places(""), Array(3).fill({ centerY: 100, height: 20 }));
  const [a, b, c] = places("split_overlaps = true");
  assert.ok(a.centerY + a.height / 2 <= b.centerY - b.height / 2);
  assert.ok(a.centerY - a.height / 2 >= 90 && b.centerY + b.height / 2 <= 110);
  assert.deepEqual(c, { centerY: 100, height: 20 });
});
