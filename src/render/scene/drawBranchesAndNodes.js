import { drawSymbol } from "../symbols.js";
import { rememberLineBounds } from "./itemBounds.js";
import { styleLineDash } from "../../model/styles.js";
import { roundedBranchSegments } from "../../layout/roundedBranches.js";

// Branches, the highlighted ancestor path, and node symbols. Each branch and symbol can be drawn
// again on its own (highlighted) by the hover pass.
export function createBranchAndNodeDrawing({
  addContent, branchStyleForLink, drawCollapsedMarker, drawLine, isSelectedTipLink, links, nodeMeta,
  nodeSymbolStyle, nodes, rectangularAncestorBranch, scope, selectedTipIds, settings
}) {
  function drawLink(link, highlighted = false) {
    const selected = isSelectedTipLink(link);
    const branchStyle = branchStyleForLink(link);
    const branchColor = branchStyle?.color || settings.branchColor;
    const branchWidth = Math.max(0.1, settings.branchWidth * (branchStyle?.widthFactor || 1));
    const branchDash = styleLineDash(branchStyle?.lineStyle, branchWidth);
    if (link.kind === "line" && link.corner) {
      drawRoundedLink(link, {
        strokeColor: selected ? "#d92d20" : highlighted ? "#d07b2c" : branchColor,
        strokeWidth: selected ? branchWidth + 2 : highlighted ? branchWidth + 1.2 : branchWidth,
        opacity: selected || highlighted ? 1 : 0.92,
        dashArray: selected || highlighted ? undefined : branchDash
      });
      return;
    }
    if (link.kind === "line") {
      drawLine([link.x1, link.y1], [link.x2, link.y2], {
        strokeColor: selected ? "#d92d20" : highlighted ? "#d07b2c" : branchColor,
        strokeWidth: selected ? branchWidth + 2 : highlighted ? branchWidth + 1.2 : branchWidth,
        opacity: selected || highlighted ? 1 : 0.92,
        dashArray: selected || highlighted ? undefined : branchDash
      });
      return;
    }
    const start = new scope.Point(link.x1, link.y1);
    const child = new scope.Point(link.x2, link.y2);
    // Not inserted until addContent places it (see primitives.js).
    let path;
    if (link.hasArc) {
      path = new scope.Path({ insert: false });
      (link.arcPoints || [[link.x1, link.y1]]).forEach((point) => path.add(new scope.Point(point)));
      path.add(child);
    } else {
      path = new scope.Path({ segments: [start, child], insert: false });
    }
    path.strokeColor = selected ? "#d92d20" : highlighted ? "#d07b2c" : branchColor;
    path.strokeWidth = selected ? branchWidth + 2 : highlighted ? branchWidth + 1.2 : branchWidth;
    path.strokeCap = "round";
    path.dashArray = selected || highlighted ? undefined : branchDash;
    path.opacity = selected || highlighted ? 1 : 0.92;
    if (!link.hasArc) rememberLineBounds(path, [link.x1, link.y1], [link.x2, link.y2], path.strokeWidth);
    addContent(path);
  }

  // A branch of the Rounded variant: a quarter circle off the parent's line, then straight on.
  // The curve lies inside the box between where it starts and the branch end.
  function drawRoundedLink(link, { strokeColor, strokeWidth, opacity, dashArray }) {
    const { curveStart, radius } = link.corner;
    const path = new scope.Path({ insert: false });
    roundedBranchSegments(curveStart, [link.x1, link.y1], [link.x2, link.y2], radius).forEach(({ point, handleIn, handleOut }) => {
      path.add(new scope.Segment(new scope.Point(point), new scope.Point(handleIn), new scope.Point(handleOut)));
    });
    path.strokeColor = strokeColor;
    path.strokeWidth = strokeWidth;
    path.strokeCap = "round";
    path.opacity = opacity;
    if (dashArray !== undefined) path.dashArray = dashArray;
    rememberLineBounds(path, curveStart, [link.x2, link.y2], strokeWidth);
    addContent(path);
  }

  function drawNodeSymbol(node, highlighted = false) {
    const selected = selectedTipIds.has(node.id);
    const symbolStyle = nodeSymbolStyle(nodeMeta.get(node.id));
    if (symbolStyle) {
      drawSymbol(scope, addContent, [node.x, node.y], {
        ...symbolStyle,
        borderColor: selected ? "#d92d20" : highlighted ? "#d07b2c" : symbolStyle.borderColor,
        borderWidth: selected ? (symbolStyle.borderWidth ?? 0) + 1.8 : highlighted ? (symbolStyle.borderWidth ?? 0) + 1 : symbolStyle.borderWidth
      });
    } else if (selected) {
      addContent(new scope.Path.Circle({
        center: [node.x, node.y],
        radius: Math.max(5, settings.labelSize * 0.42),
        fillColor: "#d92d20",
        strokeColor: "#ffffff",
        strokeWidth: 1.2
      }));
    }
  }

  // Draws everything unhighlighted. `mark(key, draw)` records the items each piece became and
  // `anchor(key)` the place where the hovered node's halo goes.
  function drawBranchesAndNodes({ anchor, mark }) {
    const ancestorBranch = rectangularAncestorBranch();

    if (ancestorBranch) {
      drawLine(ancestorBranch.start, ancestorBranch.end, {
        strokeColor: settings.branchColor,
        strokeWidth: settings.branchWidth,
        opacity: 0.92
      });
    }

    links.forEach((link, index) => {
      mark(`link:${index}`, () => drawLink(link));
    });

    nodes.forEach((node) => {
      mark(`symbol:${node.id}`, () => drawNodeSymbol(node));
      drawCollapsedMarker(node, mark);
      anchor(`node:${node.id}`);
    });
  }

  return { drawBranchesAndNodes, drawLink, drawNodeSymbol };
}
