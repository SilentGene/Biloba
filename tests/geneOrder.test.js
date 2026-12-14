import test from "node:test";
import assert from "node:assert/strict";
import {
  prodigalIndex,
  geneRows,
  geneCoordinates,
  savedGeneIndex,
  geneStyle,
  geneTicks,
  geneLegend,
} from "../src/datasets/geneOrder.js";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetEditableText } from "../src/datasets/editing.js";
import {
  datasetShownInLayout,
  datasetTrackPixelSpan,
} from "../src/datasets/tracks.js";
import { readProjectToml } from "../src/io/projectFile.js";
import { archiveText, projectInfo } from "../src/library/project.js";
import { createDefaultSettings } from "../src/model/settings.js";
import {
  createGeneDrawing,
  geneOutline,
} from "../src/render/scene/geneOrder.js";
import { createDatasetRowLookup } from "../src/render/scene/datasetRows.js";
import { guideExamples } from "../src/ui/datasetGuide/guideExamples.js";
const blob = new Blob([
  ">MAG_A_2_1 # 1001 # 1200 # 1 # ID=1_1;partial=00\r\nAAAA\n>MAG_A_2_2 # 1120 # 1340 # -1 # ID=1_2\nM\n>MAG_A_2_3 # 1551 # 1650 # +1\nM\n>MAG_A_3_1 # 30 # 60 # 1\nA",
]);
const parse = (index, row) =>
  geneRows(
    { text: "id\tsfg1\tsfg2\n" + row, sep: "\t" },
    (_, r, m) => Error(r.lineNumber + " " + m),
    index,
  );
test("Prodigal IDs keep contig suffixes, order, negative strand, copies, gaps, overlapping lanes and inclusive endpoints", async () => {
  const idx = await prodigalIndex(blob);
  const {
    rows: [a, b],
  } = parse(idx, "A\tMAG_A_2_3;MAG_A_2_1\tMAG_A_2_2\nB\t-\tMAG_A_3_1");
  assert.equal(a.contig, "MAG_A_2");
  assert.equal(a.span, 650);
  assert.equal(b.span, 31);
  assert.deepEqual(
    a.genes.map((g) => [g.start, g.strand, g.lane, g.column]),
    [
      [1001, 1, 0, 0],
      [1120, -1, 1, 1],
      [1551, 1, 0, 0],
    ],
  );
  const embedded = geneCoordinates(a.genes);
  assert.equal(embedded.length, 3);
  assert.equal(savedGeneIndex(embedded).get("MAG_A_2_2").strand, -1);
});
test("reject ambiguous short IDs, missing coordinates, duplicate tips, full headers and mixed contigs", async () => {
  const idx = await prodigalIndex(blob);
  assert.throws(
    () => parse(idx, "A\tMAG_A_2_1\tMAG_A_3_1"),
    /A.*Mixed contigs.*sfg2.*MAG_A_2.*MAG_A_3/,
  );
  assert.throws(() => parse(idx, "A\tMAG_A_2_1;MAG_A_3_1"), /Mixed contigs/);
  assert.throws(
    () => parse(idx, "A\tMAG_A_2_1\tMAG_A_2_1"),
    /Duplicate gene ID/,
  );
  assert.throws(
    () => parse(idx, "A\tMAG_A_2_1\nA\tMAG_A_2_3"),
    /duplicate tip/,
  );
  assert.throws(() => parse(idx, "A\tbad_id"), /not found/);
  assert.throws(() => parse(idx, "A\t>MAG_A_2_1 # 1 # 5 # 1"), /not found/);
  await prodigalIndex(new Blob([">MAG_A_2_8 # 9 # 30 # 1\nAAA"]), idx);
  assert.throws(() => parse(idx, "A\tMAG_A_2_1\tMAG_A_2_8"), /Mixed contigs/);
  await prodigalIndex(blob, idx);
  assert.throws(() => parse(idx, "A\tMAG_A_2_1"), /Duplicate gene ID/);
  for (const bad of [
    "no_header",
    ">unparsed # 1 # 10 # 1",
    ">A_1 # 12 # 2 # -1",
    ">A_1 # 1 # 10 # 0",
  ])
    await assert.rejects(prodigalIndex(new Blob([bad])), /Invalid Prodigal/);
});
test("BBA round-trip embeds only referenced coordinates and preserves display controls", () => {
  const dataset = describeDataset(guideExamples.gene_order);
  Object.assign(dataset.config.gene, {
    arrow_style: "none",
    track_width: 411,
    show_axis: false,
    color_palette: ["#aa0000", "#00aa00"],
  });
  const project = {
    trees: [{ name: "Demo", newick: "(Tip_A,Tip_C);", rooted: true }],
    activeTree: 0,
    settings: createDefaultSettings(),
    datasets: [dataset],
    legends: [],
  };
  const text = archiveText(project, projectInfo(project));
  assert.doesNotMatch(text, /scf_B_/);
  const [restored] = readProjectToml(text).datasets;
  assert.equal(restored.rows[0].genes[1].strand, -1);
  assert.equal(geneStyle(restored).shape, "none");
  assert.equal(geneStyle(restored).axis, false);
  assert.equal(datasetTrackPixelSpan([restored], 20, 14), 411);
  assert.equal(datasetShownInLayout(restored, "circular"), false);
  assert.equal(datasetShownInLayout(restored, "rectangular"), true);
  assert.equal(geneLegend(restored).entries[1].name, "sfg2");
  assert.match(datasetEditableText(restored), /#aa0000/);
});
test("all symbols preserve endpoints in both directions, rectangles suppress direction", () => {
  for (const [shape, n] of [
    ["none", 4],
    ["thin", 7],
    ["swallowtail", 6],
    ["block", 5],
  ]) {
    for (const [a, b] of [
      [1, 52],
      [52, 1],
      [2, 2.1],
    ]) {
      const path = geneOutline(shape, a, b, 0, 20);
      assert.equal(path.length, n);
      assert.equal(Math.min(...path.map((p) => p[0])), Math.min(a, b));
      assert.equal(Math.max(...path.map((p) => p[0])), Math.max(a, b));
      assert.equal(
        path.some(([x, y]) => y === 0 && x === b),
        shape !== "none",
      );
    }
  }
});
test("renderer shares one bp scale, independently offsets each row and labels the true endpoint", () => {
  const ds = describeDataset(guideExamples.gene_order);
  ds.config.gene.track_width = 926;
  const labels = [],
    paths = [];
  class Path {
    constructor(v) {
      paths.push(v.segments);
    }
  }
  Path.Rectangle = class {};
  const draw = createGeneDrawing({
    ...createDatasetRowLookup({}),
    addContent() {},
    drawLine() {},
    drawText: (s) => labels.push(s),
    leafGap: 20,
    leaves: [{ id: "Tip_A" }, { id: "Tip_B" }],
    positions: new Map([
      ["Tip_A", [0, 0]],
      ["Tip_B", [0, 20]],
    ]),
    rectPoint: (p) => p,
    rectDatasetStartX: 22,
    rectTop: 0,
    rectHeight: 20,
    scope: { Path },
  });
  draw(ds, 0);
  assert.equal(paths.length, 4);
  assert.equal(paths[0][0][0], 22);
  assert.equal(paths[0][2][0], 22 + 435);
  assert.equal(paths[1][2][0], 22 + 510);
  assert.ok(labels.includes("926 bp"));
  assert.deepEqual(geneTicks(1, 380), [0, 1]);
});
