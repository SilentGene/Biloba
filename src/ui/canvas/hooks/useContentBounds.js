import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../../datasets/config.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";
import { msaExtraExtent } from "../../../datasets/msa.js";

// The area the drawing covers, including labels and dataset tracks.
export function useContentBounds({
  cladeAnnotations, collapsedMarkerPoints, cx, cy, datasetTrackBaseRadius, datasetTrackSpan,
  datasets, isRectangular, isUnrooted, leafGap, leafLabelTargets, links, nodeMeta, nodeSymbolStyle, nodes,
  radialLayoutScale, rectDatasetStartX, rectHeight, rectLeft, rectTop, rectangularAncestorBranch,
  rotateBoardPoint, settings, viewHeight, viewWidth
}) {
  function heatmapColnameBoundsPadding(position) {
    return datasets.reduce((max, dataset) => {
      if (dataset.type !== "HEATMAP") return max;
      const colnameConfig = dataset.config?.colname || {};
      if (!heatmapConfigBoolean(colnameConfig, "show_colname", true)) return max;
      const configuredPosition = String(heatmapConfigValue(colnameConfig, "colname_position", "top")).toLowerCase() === "bottom" ? "bottom" : "top";
      if (configuredPosition !== position) return max;
      const fontSize = Math.max(1, heatmapConfigNumber(colnameConfig, "colname_size", 10));
      const shift = Math.max(0, heatmapConfigNumber(colnameConfig, "colname_distance", 8) - 8);
      const rotation = Math.abs(heatmapConfigNumber(colnameConfig, "colname_rotation", 0) % 180);
      const columns = dataset.columns?.length ? dataset.columns : ["value"];
      const longest = Math.max(arrayMax(columns.map((column) => String(column).length)), 1);
      const textWidth = longest * fontSize * 0.62;
      const textHeight = fontSize * 1.25;
      const verticalExtent = rotation > 45 && rotation < 135 ? textWidth : textHeight;
      return Math.max(max, verticalExtent + shift + 12);
    }, 0);
  }

  // Alignments draw a ruler above the tips and consensus and conservation rows below them.
  function msaBoundsPadding(side) {
    return datasets.reduce((max, dataset) => (
      dataset.type === "MSA" ? Math.max(max, msaExtraExtent(dataset, leafGap)[side]) : max
    ), 0);
  }

  function collapsedDescriptionGeometry(node) {
    const annotation = cladeAnnotations.find((item) => item.nodeId === node.id);
    const points = annotation?.text.trim() && collapsedMarkerPoints(node);
    if (!points) return null;
    const right = arrayMax(points.map(([x]) => x));
    const middle = (arrayMin(points.map(([, y]) => y)) + arrayMax(points.map(([, y]) => y))) / 2;
    return { annotation, point: [right + annotation.offsetX, middle + annotation.offsetY + annotation.fontSize * 0.35] };
  }

  function getContentBounds() {
    // A running min/max: big circular trees have well over 100,000 points, too many for
    // spreading them into Math.min, which runs out of stack.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const addPoint = (x, y) => {
      const [px, py] = rotateBoardPoint([x, y]);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    };
    const addBox = (left, top, right, bottom) => {
      addPoint(left, top);
      addPoint(right, bottom);
    };
    nodes.forEach((node) => {
      const style = nodeSymbolStyle(nodeMeta.get(node.id));
      const radius = style ? Math.max(4, (style.size ?? 5) + (style.borderWidth ?? 0)) : 4;
      addBox(node.x - radius, node.y - radius, node.x + radius, node.y + radius);
    });
    nodes.forEach((node) => {
      collapsedMarkerPoints(node)?.forEach(([x, y]) => addPoint(x, y));
      const description = collapsedDescriptionGeometry(node);
      if (description) {
        const { annotation, point: [x, y] } = description;
        const lines = annotation.text.split("\n");
        const context = document.createElement("canvas").getContext("2d");
        context.font = `${annotation.italic ? "italic " : ""}${annotation.bold ? "bold " : ""}${annotation.fontSize}px ${settings.labelFont || "Arial"}`;
        const width = arrayMax(lines.map((line) => context.measureText(line).width));
        addBox(x - 2, y - annotation.fontSize, x + width + 4, y + (lines.length - 1) * annotation.fontSize * 1.3 + 4);
      }
    });
    const ancestorBranch = rectangularAncestorBranch();
    if (ancestorBranch) {
      addPoint(ancestorBranch.start[0], ancestorBranch.start[1]);
      addPoint(ancestorBranch.end[0], ancestorBranch.end[1]);
    }
    links.forEach((link) => {
      addPoint(link.x1, link.y1);
      addPoint(link.x2, link.y2);
      if (link.kind === "radial" && link.hasArc) {
        (link.arcPoints || []).forEach((point) => addPoint(point[0], point[1]));
      }
    });
    if (isRectangular) {
      addBox(
        rectLeft - 12,
        rectTop - 52 - Math.max(heatmapColnameBoundsPadding("top"), msaBoundsPadding("top")),
        rectDatasetStartX + datasetTrackSpan + 64,
        rectTop + rectHeight + 24 + Math.max(heatmapColnameBoundsPadding("bottom"), msaBoundsPadding("bottom"))
      );
    } else if (isUnrooted) {
      nodes.forEach((node) => addBox(node.x - 16, node.y - 16, node.x + 16, node.y + 16));
    } else {
      const ringRadius = datasetTrackBaseRadius + datasetTrackSpan + 12;
      const horizontalRadius = ringRadius * radialLayoutScale;
      const verticalRadius = ringRadius * radialLayoutScale;
      addBox(cx - horizontalRadius, cy - verticalRadius, cx + horizontalRadius, cy + verticalRadius);
    }
    if (settings.showLabels) {
      leafLabelTargets.forEach((target) => {
        addBox(target.box.left, target.box.top, target.box.right, target.box.bottom);
        addPoint(target.guideFrom[0], target.guideFrom[1]);
        addPoint(target.guideTo[0], target.guideTo[1]);
      });
    }
    if (minX === Infinity) return { minX: 0, minY: 0, width: viewWidth, height: viewHeight };
    return { minX, minY, maxX, maxY, width: Math.max(maxX - minX, 1), height: Math.max(maxY - minY, 1) };
  }

  return { collapsedDescriptionGeometry, getContentBounds };
}
