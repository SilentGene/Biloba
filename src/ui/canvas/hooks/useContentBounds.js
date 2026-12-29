import { heatmapConfigBoolean, heatmapConfigNumber, heatmapConfigValue } from "../../../datasets/config.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";
import { geneRowMetrics, geneScaleExtent, geneStyle } from "../../../datasets/geneOrder.js";
import { msaExtraExtent } from "../../../datasets/msa.js";
import { binarySymbolMetrics, trackNameLift } from "../../../datasets/tracks.js";
import { barAxisFontSize, barAxisPosition } from "../../../datasets/barAxis.js";

// The area the drawing covers, including labels and dataset tracks.
export function useContentBounds({
  cladeAnnotations, collapsedMarkerPoints, cx, cy, datasetTrackBaseRadius, datasetTrackSpan,
  datasets, isRectangular, isUnrooted, leafGap, leafLabelTargets, links, nodeMeta, nodeSymbolStyle, nodes,
  radialLayoutScale, rectDatasetStartX, rectLeft, rectangularAncestorBranch, rowsBottom, rowsTop,
  nodeBars = null, rotateBoardPoint, settings, timeAxis = null, viewHeight, viewWidth
}) {
  function heatmapColnameBoundsPadding(position) {
    return datasets.reduce((max, dataset) => {
      if (dataset.type !== "HEATMAP") return max;
      const colnameConfig = dataset.config?.colname || {};
      if (!heatmapConfigBoolean(colnameConfig, "show_colname", true)) return max;
      const configuredPosition = String(heatmapConfigValue(colnameConfig, "colname_position", "top")).toLowerCase() === "bottom" ? "bottom" : "top";
      if (configuredPosition !== position) return max;
      const fontSize = Math.max(1, heatmapConfigNumber(colnameConfig, "colname_size", 10));
      // A larger distance, or colname_offset_y away from the tips, needs more room.
      const offsetY = heatmapConfigNumber(colnameConfig, "colname_offset_y", 0);
      const shift = Math.max(0, heatmapConfigNumber(colnameConfig, "colname_distance", 8) - 8 + (position === "bottom" ? offsetY : -offsetY));
      // Drawn upright at rotation 0 (see drawAlignedHeatmapColumnName).
      const radians = ((heatmapConfigNumber(colnameConfig, "colname_rotation", 0) - 90) * Math.PI) / 180;
      const columns = dataset.columns?.length ? dataset.columns : ["value"];
      const longest = Math.max(arrayMax(columns.map((column) => String(column).length)), 1);
      const textWidth = longest * fontSize * 0.62;
      const textHeight = fontSize * 1.25;
      const verticalExtent = textWidth * Math.abs(Math.sin(radians)) + textHeight * Math.abs(Math.cos(radians));
      return Math.max(max, verticalExtent + shift + 12 + (position === "bottom" ? trackNameLift(leafGap, settings) : 0));
    }, 0);
  }

  // Bar charts' value axes sit below the last tip (or above the first), with their numbers beyond
  // the ticks; a chart's title moves up over a top axis.
  function barAxisBoundsPadding(side) {
    return datasets.reduce((max, dataset) => {
      if (dataset.type !== "BAR" || !heatmapConfigBoolean(dataset.config?.bar || {}, "show_y_axis", false)) return max;
      if (barAxisPosition(dataset) !== side) return max;
      // Above, the title's own room (the 52 px kept for titles) moves up by the axis.
      if (side === "top") return Math.max(max, barAxisFontSize(dataset) * 1.2 + 16);
      return Math.max(max, leafGap / 2 + barAxisFontSize(dataset) * 1.2 + 12);
    }, 0);
  }

  // Alignments draw a ruler above the tips and consensus and conservation rows below them.
  function msaBoundsPadding(side) {
    return datasets.reduce((max, dataset) => (
      dataset.type === "MSA" ? Math.max(max, msaExtraExtent(dataset, leafGap)[side]) : max
    ), 0);
  }

  // Gene orders draw one scale bar below the last tip.
  function geneScaleBoundsPadding() {
    return datasets.reduce((max, dataset) => (
      dataset.type === "GENE_ORDER" ? Math.max(max, geneScaleExtent(dataset, leafGap)) : max
    ), 0);
  }

  // Named tracks: their names move away from the tips where the rows are high.
  function nameLift() {
    return datasets.some(({ type }) => ["BAR", "BINARY", "COLORED_STRIP", "HEATMAP"].includes(type)) ? trackNameLift(leafGap, settings) : 0;
  }

  // How far the first and the last tip's own rows reach past them: far when a few tips share the
  // height.
  function rowReach() {
    return datasets.reduce((max, dataset) => {
      if (["BAR", "COLORED_STRIP", "HEATMAP"].includes(dataset.type)) return Math.max(max, leafGap / 2);
      if (dataset.type === "BINARY") return Math.max(max, binarySymbolMetrics(dataset, leafGap).radius);
      if (dataset.type !== "GENE_ORDER") return max;
      const { geneHeight, geneShift } = geneRowMetrics(geneStyle(dataset), leafGap);
      return Math.max(max, geneHeight / 2 - geneShift);
    }, 0);
  }

  function collapsedDescriptionGeometry(node) {
    const annotation = cladeAnnotations.find((item) => item.nodeId === node.id);
    const points = annotation?.text.trim() && collapsedMarkerPoints(node);
    if (!points) return null;
    const baseline = annotation.fontSize * 0.35;
    if (isRectangular) {
      const right = arrayMax(points.map(([x]) => x));
      const middle = (arrayMin(points.map(([, y]) => y)) + arrayMax(points.map(([, y]) => y))) / 2;
      return {
        annotation,
        point: [right + annotation.offsetX, middle + annotation.offsetY + baseline],
        rotation: 0,
        justification: "left"
      };
    }
    // Circular and unrooted: past the triangle's base, pointing away from the clade's node like
    // tip labels (turned half a circle on the left so it is never upside down). offsetX moves it
    // outwards, offsetY sideways.
    const [apex, ...base] = points;
    const baseMiddle = [
      base.reduce((sum, [x]) => sum + x, 0) / base.length,
      base.reduce((sum, [, y]) => sum + y, 0) / base.length
    ];
    const length = Math.hypot(baseMiddle[0] - apex[0], baseMiddle[1] - apex[1]) || 1;
    const dirX = (baseMiddle[0] - apex[0]) / length;
    const dirY = (baseMiddle[1] - apex[1]) / length;
    const reach = arrayMax(points.map(([x, y]) => (x - apex[0]) * dirX + (y - apex[1]) * dirY));
    const along = reach + 4 + annotation.offsetX;
    const flip = dirX < 0;
    // Down the text's lines (after turning), to put the baseline below the axis of the clade.
    const downX = flip ? dirY : -dirY;
    const downY = flip ? -dirX : dirX;
    const angle = (Math.atan2(dirY, dirX) * 180) / Math.PI + (flip ? 180 : 0);
    return {
      annotation,
      point: [
        apex[0] + dirX * along + downX * (baseline + annotation.offsetY),
        apex[1] + dirY * along + downY * (baseline + annotation.offsetY)
      ],
      rotation: angle,
      justification: flip ? "right" : "left"
    };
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
        const { annotation, justification, point: [x, y], rotation } = description;
        const lines = annotation.text.split("\n");
        const context = document.createElement("canvas").getContext("2d");
        context.font = `${annotation.italic ? "italic " : ""}${annotation.bold ? "bold " : ""}${annotation.fontSize}px ${settings.labelFont || "Arial"}`;
        const width = arrayMax(lines.map((line) => context.measureText(line).width));
        const left = justification === "right" ? -width - 4 : -2;
        const right = justification === "right" ? 2 : width + 4;
        const top = -annotation.fontSize;
        const bottom = (lines.length - 1) * annotation.fontSize * 1.3 + 4;
        // The text box's corners, turned around the anchor as the text is.
        const radians = ((rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        [[left, top], [right, top], [right, bottom], [left, bottom]].forEach(([dx, dy]) => {
          addPoint(x + dx * cos - dy * sin, y + dx * sin + dy * cos);
        });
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
        rowsTop - Math.max(
          rowReach(),
          52 + Math.max(nameLift() + Math.max(heatmapColnameBoundsPadding("top"), barAxisBoundsPadding("top")), msaBoundsPadding("top"))
        ),
        rectDatasetStartX + datasetTrackSpan + 64,
        rowsBottom + Math.max(
          rowReach(),
          24 + Math.max(heatmapColnameBoundsPadding("bottom"), msaBoundsPadding("bottom"), barAxisBoundsPadding("bottom"), geneScaleBoundsPadding())
        )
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
    // The time axis with its labels (model/timeAxis.js).
    if (timeAxis) addBox(timeAxis.box.left, timeAxis.box.top, timeAxis.box.right, timeAxis.box.bottom);
    // Node bars can reach past the root.
    if (nodeBars) {
      const half = (Number(settings.nodeBarThickness) || 0) / 2 + (Number(settings.nodeBarBorderWidth) || 0);
      nodeBars.forEach(({ from, to }) => {
        addBox(from[0] - half, from[1] - half, from[0] + half, from[1] + half);
        addBox(to[0] - half, to[1] - half, to[0] + half, to[1] + half);
      });
    }
    if (minX === Infinity) return { minX: 0, minY: 0, width: viewWidth, height: viewHeight };
    return { minX, minY, maxX, maxY, width: Math.max(maxX - minX, 1), height: Math.max(maxY - minY, 1) };
  }

  return { collapsedDescriptionGeometry, getContentBounds };
}
