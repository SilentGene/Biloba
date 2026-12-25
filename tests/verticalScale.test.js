import assert from "node:assert/strict";
import test from "node:test";
import { barAxisFontSize } from "../src/datasets/barAxis.js";
import { geneScaleExtent, geneScaleOffset } from "../src/datasets/geneOrder.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { createBarLabelDrawing } from "../src/render/scene/barLabels.js";
import { createBarDrawing, rectangularBarAxisExtent } from "../src/render/scene/bars.js";
import { createGeneOrderDrawing } from "../src/render/scene/geneOrder.js";
import { createHeatmapDrawing } from "../src/render/scene/heatmap.js";
import { createTrackDrawing } from "../src/render/scene/tracks.js";
import { useContentBounds as createContentBounds } from "../src/ui/canvas/hooks/useContentBounds.js";
import { createPointMapping } from "../src/ui/canvas/hooks/usePointMapping.js";

const leafCount = 41;
const leafGap = 18;
const rectTop = 66;
const rectHeight = (leafCount - 1) * leafGap;
const leaves = Array.from({ length: leafCount }, (_, index) => ({ id: `n-${index}`, name: `t${index}` }));
const positions = new Map(leaves.map((leaf, index) => [leaf.id, { leafIndex: index, distance: 1, isLeaf: true }]));

// The point mapping of a rectangular tree, the heights of its first and last leaf, and what the
// drawing functions are given, which only records what is drawn.
function scaled(layoutScaleY, options = {}) {
  const settings = { ...createDefaultSettings(), layoutScaleY };
  const mapping = createPointMapping({
    cx: 430, cy: 345, isRectangular: true, isRooted: false, leafGap, leaves, maxDepth: 1, maxDistance: 1,
    positions, rectHeight, rectLeft: 62, rectSlotCount: leafCount, rectTop, rectWidth: 430, settings, ...options
  });
  const lines = [];
  const names = [];
  const item = () => ({ bounds: { left: 0, right: 0, width: 10 }, translate() {} });
  const scene = {
    addContent() {},
    drawAlignedHeatmapColumnName: (text, x, y, side) => names.push({ text, y, side }),
    drawHeatmapBackground() {},
    drawLine: (from, to) => lines.push([from[1], to[1]]),
    drawText: item,
    heatmapRowForLeaf: (leaf, rowMap) => rowMap.get(leaf.name),
    isRectangular: true, isUnrooted: false, leafGap,
    leafHeatmapRowMap: (dataset) => new Map(dataset.rows.map((row) => [row.id, row])),
    leaves, positions, rectDatasetStartX: 700, rectPoint: mapping.rectPoint,
    rowsBottom: mapping.rowsBottom, rowsTop: mapping.rowsTop,
    scope: { Path: Object.assign(class {}, { Rectangle: class {} }), PointText: class { bounds = { width: 10 }; } },
    settings
  };
  return {
    first: mapping.rectPoint(positions.get("n-0"))[1],
    last: mapping.rectPoint(positions.get(`n-${leafCount - 1}`))[1],
    lines, mapping, names, scene, settings
  };
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

for (const scale of [0.7, 1, 1.35]) {
  test(`vertical scale ${scale}: the drawn rows run from the first to the last leaf`, () => {
    const { first, last, mapping } = scaled(scale);
    near(mapping.rowsTop, first);
    near(mapping.rowsBottom, last);
    near(last - first, rectHeight * scale);
  });

  test(`vertical scale ${scale}: track titles and column names keep their distance`, () => {
    const { first, last, names, scene } = scaled(scale);
    createBarLabelDrawing(scene).drawTrackTitle("title", 0, 20, {});
    const { drawHeatmapDataset } = createHeatmapDrawing(scene);
    const heatmap = (position) => ({ columns: ["a"], rows: [], config: { colname: { colname_position: position } } });
    drawHeatmapDataset(heatmap("top"), 0);
    drawHeatmapDataset(heatmap("bottom"), 0);
    assert.deepEqual(names.map(({ side }) => side), ["top", "top", "bottom"]);
    near(names[0].y, first - 8);
    near(names[1].y, first - 8);
    near(names[2].y, last + 8);
  });

  test(`vertical scale ${scale}: a bar chart's baseline spans the leaves, its title clears a top axis`, () => {
    const { first, last, lines, names, scene } = scaled(scale);
    const { drawBarColumnLabel } = createBarLabelDrawing(scene);
    const dataset = { name: "bars", columns: ["a"], rows: [], config: { bar: { show_y_axis: true, y_axis_position: "top" } } };
    const stats = { max: 10, maxSum: 10, byColumn: { a: { max: 10 } } };
    createBarDrawing({ ...scene, drawBarColumnLabel }).drawRectangularBarDataset(dataset, 0, stats);
    near(lines[0][0], first);
    near(lines[0][1], last);
    assert.equal(names.length, 1);
    near(names[0].y, first - leafGap / 2 - rectangularBarAxisExtent(barAxisFontSize(dataset)) - 4);
  });

  test(`vertical scale ${scale}: the gene order scale bar is below the last leaf`, () => {
    const { last, lines, scene } = scaled(scale);
    const row = { id: "t0", gene: "nifH", start: 1, end: 900, strand: 1 };
    createGeneOrderDrawing(scene).drawGeneOrderDataset({ type: "GENE_ORDER", rows: [row], config: {} }, 0);
    // The bar and the marks at its ends are drawn last.
    near(lines.at(-3)[0], last + geneScaleOffset(leafGap));
  });

  test(`vertical scale ${scale}: the line of other datasets spans the leaves`, () => {
    const { first, last, lines, scene } = scaled(scale);
    createTrackDrawing({ ...scene, datasets: [{ type: "OTHER", config: {} }] }).drawDatasetTracks();
    near(lines[0][0], first);
    near(lines[0][1], last);
  });

  test(`vertical scale ${scale}: the content bounds hold titles and scale bar`, () => {
    const { first, last, mapping, settings } = scaled(scale);
    const dataset = { type: "GENE_ORDER", rows: [], config: {} };
    const { getContentBounds } = createContentBounds({
      cladeAnnotations: [], collapsedMarkerPoints: () => null, datasetTrackSpan: 100, datasets: [dataset],
      isRectangular: true, leafGap, leafLabelTargets: [], links: [], nodes: [], rectDatasetStartX: 700, rectLeft: 62,
      rectangularAncestorBranch: () => null, rotateBoardPoint: (point) => point,
      rowsBottom: mapping.rowsBottom, rowsTop: mapping.rowsTop, settings
    });
    const { minY, maxY } = getContentBounds();
    near(minY, first - 52);
    near(maxY, last + 24 + geneScaleExtent(dataset, leafGap));
  });
}

test("other layouts keep the unscaled rows", () => {
  const { mapping } = scaled(1.35, { isRectangular: false, isUnrooted: true });
  assert.deepEqual([mapping.rowsTop, mapping.rowsBottom], [rectTop, rectTop + rectHeight]);
});
