import paper from "paper/dist/paper-core.js";
import {
  barDatasetTrackWidth,
  binaryDatasetTrackWidth,
  coloredStripTrackWidth,
  datasetAttachedToLabels,
  datasetTrackMarginSlots,
  heatmapDatasetStats,
  heatmapDatasetTrackWidth
} from "../../datasets/tracks.js";
import { geneTrackWidth } from "../../datasets/geneOrder.js";
import { msaTrackWidth } from "../../datasets/msa.js";

// All dataset tracks, and the halo drawn around the hovered node.
export function createTrackDrawing({
  addContent, datasets, drawBarDataset, drawBinaryDataset, drawColoredStripDataset,
  drawGeneOrderDataset, drawHeatmapDataset, drawLine, drawMsaDataset, drawRadialRing, isRectangular, isUnrooted, leafGap,
  markDataset = (_dataset, draw) => draw(), outer, rectDatasetStartX, rectHeight, rectTop, scope, settings
}) {
  const attachEnabled = !isUnrooted && !(isRectangular && settings.invertTree);

  function drawDatasetTracks() {
    let trackOffset = 0;
    datasets.forEach((dataset, index) => markDataset(dataset, () => {
      if (attachEnabled && datasetAttachedToLabels(dataset)) {
        // Drawn right behind each tip label; takes no room in the aligned track column.
        const margin = datasetTrackMarginSlots(dataset) * settings.ringGap;
        if (dataset.type === "HEATMAP") drawHeatmapDataset({ ...dataset, stats: heatmapDatasetStats(dataset) }, margin, true);
        else drawBinaryDataset(dataset, margin, true);
        return;
      }
      trackOffset += datasetTrackMarginSlots(dataset) * settings.ringGap;
      if (dataset.type === "HEATMAP") {
        if (isUnrooted) return;
        drawHeatmapDataset({ ...dataset, stats: heatmapDatasetStats(dataset) }, trackOffset);
        trackOffset += heatmapDatasetTrackWidth(dataset, settings.ringGap, leafGap);
        return;
      }
      if (dataset.type === "COLORED_STRIP") {
        if (isUnrooted) return;
        drawColoredStripDataset(dataset, trackOffset);
        trackOffset += coloredStripTrackWidth(dataset);
        return;
      }
      if (dataset.type === "BAR") {
        if (isUnrooted) return;
        drawBarDataset(dataset, trackOffset);
        trackOffset += barDatasetTrackWidth(dataset, settings.ringGap);
        return;
      }
      if (dataset.type === "BINARY") {
        if (isUnrooted) return;
        drawBinaryDataset(dataset, trackOffset);
        trackOffset += binaryDatasetTrackWidth(dataset, leafGap);
        return;
      }
      if (dataset.type === "GENE_ORDER") {
        if (!isRectangular) return;
        drawGeneOrderDataset(dataset, trackOffset);
        trackOffset += geneTrackWidth(dataset);
        return;
      }
      if (dataset.type === "MSA") {
        if (!isRectangular) return;
        drawMsaDataset(dataset, trackOffset);
        trackOffset += msaTrackWidth(dataset, leafGap);
        return;
      }
      if (!isRectangular && !isUnrooted) {
        drawRadialRing(outer + trackOffset, {
          strokeColor: dataset.color,
          strokeWidth: 8,
          dashArray: [18 + index * 7, 12 + index * 2],
          opacity: 0.72
        });
      } else {
        drawLine(
          [rectDatasetStartX + trackOffset, rectTop],
          [rectDatasetStartX + trackOffset, rectTop + rectHeight],
          {
            strokeColor: dataset.color,
            strokeWidth: 8,
            opacity: 0.72,
            dashArray: [18 + index * 7, 12 + index * 2]
          }
        );
      }
      trackOffset += settings.ringGap;
    }));
  }

  function drawNodeHalo(node) {
    const radius = Math.max(7, settings.labelSize * 0.62);
    const halo = new scope.Path.Circle({
      center: [node.x, node.y],
      radius: radius + 3,
      fillColor: new paper.Color(0.96, 0.48, 0.1, 0.16)
    });
    addContent(halo);
    addContent(new scope.Path.Circle({
      center: [node.x, node.y],
      radius,
      fillColor: new paper.Color(1, 0.96, 0.84, 0.94),
      strokeColor: "#d07b2c",
      strokeWidth: Math.max(1.6, settings.branchWidth + 0.8)
    }));
  }

  return { drawDatasetTracks, drawNodeHalo };
}
