import { clampNumber } from "../../../utils/numbers.js";
import { defaultSettings } from "../../../model/settings.js";

// Node symbols and where branch labels sit on their branch.
export function useBranchLabelPlacement({ cx, cy, explicitNodeStyleForNode, incomingLinkByChildId, nodes, settings }) {
  function nodeSymbolStyle(meta) {
    if (!meta || meta.node.collapsed) return null;
    const explicitStyle = explicitNodeStyleForNode(meta.node.id);
    const isLeaf = !meta.node.children.length;
    let baseStyle = null;
    // A node given only some symbol settings (a rule setting only the fill, say) takes the rest
    // from the global symbol settings, even where global symbols are switched off.
    if (isLeaf && (settings.showLeafSymbol || explicitStyle)) {
      baseStyle = {
        shape: settings.leafSymbolShape,
        fillColor: settings.leafSymbolFillColor,
        borderColor: settings.leafSymbolBorderColor,
        borderWidth: settings.leafSymbolBorderWidth,
        size: settings.leafSymbolSize
      };
    }
    if (!isLeaf && (settings.showInternalSymbol || explicitStyle)) {
      baseStyle = {
        shape: settings.internalSymbolShape,
        fillColor: settings.internalSymbolFillColor,
        borderColor: settings.internalSymbolBorderColor,
        borderWidth: settings.internalSymbolBorderWidth,
        size: settings.internalSymbolSize
      };
    }
    if (explicitStyle) return { ...(baseStyle || {}), ...explicitStyle };
    return baseStyle;
  }

  // How far labels are moved across their branch (settings.nodeLabelOffset, positive = up).
  const crossOffset = clampNumber(settings.nodeLabelOffset, -200, 200, defaultSettings.nodeLabelOffset);

  // The branch's start and end, and its direction turned so that text along it reads left to
  // right; the label's "up" is then (dy, -dx).
  function readableDirection(incoming) {
    const start = incoming.kind === "radial" && incoming.hasArc && incoming.arcPoints?.length
      ? incoming.arcPoints[incoming.arcPoints.length - 1]
      : [incoming.x1, incoming.y1];
    const end = [incoming.x2, incoming.y2];
    let dx = end[0] - start[0];
    let dy = end[1] - start[1];
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    let rotation = Math.atan2(dy, dx) * (180 / Math.PI);
    if (rotation > 90 || rotation < -90) {
      rotation += rotation > 90 ? -180 : 180;
      dx *= -1;
      dy *= -1;
    }
    return { start, end, dx, dy, rotation };
  }

  function branchLabelAnchor(nodeId, placement = "text") {
    const incoming = incomingLinkByChildId.get(nodeId);
    if (!incoming) {
      const fallback = nodes.find((node) => node.id === nodeId);
      return fallback
        ? [fallback.x, fallback.y + (placement === "text" ? settings.nodeLabelSize + 4 : 0) - crossOffset]
        : [cx, cy];
    }
    const position = clampNumber(settings.nodeLabelPosition, 0, 100, defaultSettings.nodeLabelPosition) / 100;
    let branchPoint;
    let labelOffset = [0, Math.max(10, settings.nodeLabelSize * 0.9)];
    if (incoming.kind === "radial") {
      const radialStart = incoming.hasArc && incoming.arcPoints?.length
        ? incoming.arcPoints[incoming.arcPoints.length - 1]
        : [incoming.x1, incoming.y1];
      branchPoint = [
        radialStart[0] + (incoming.x2 - radialStart[0]) * position,
        radialStart[1] + (incoming.y2 - radialStart[1]) * position
      ];
      const dx = incoming.x2 - radialStart[0];
      const dy = incoming.y2 - radialStart[1];
      const length = Math.hypot(dx, dy) || 1;
      const offset = Math.max(10, settings.nodeLabelSize * 0.9);
      labelOffset = [(dx / length) * offset, (dy / length) * offset];
    } else {
      branchPoint = [
        incoming.x1 + (incoming.x2 - incoming.x1) * position,
        incoming.y1 + (incoming.y2 - incoming.y1) * position
      ];
    }
    const { dx, dy } = readableDirection(incoming);
    const shifted = [branchPoint[0] + dy * crossOffset, branchPoint[1] - dx * crossOffset];
    if (placement !== "text") return shifted;
    return [
      shifted[0] + labelOffset[0],
      shifted[1] + labelOffset[1]
    ];
  }

  function branchLabelTextPlacement(nodeId) {
    const incoming = incomingLinkByChildId.get(nodeId);
    if (!incoming) return { point: branchLabelAnchor(nodeId, "text"), rotation: 0 };
    const { start, end, dx, dy, rotation } = readableDirection(incoming);
    const position = clampNumber(settings.nodeLabelPosition, 0, 100, defaultSettings.nodeLabelPosition) / 100;
    // Text sits this far below the branch (towards the bottom of the text), less the user's offset.
    const offset = Math.max(9, settings.nodeLabelSize * 0.95) - crossOffset;
    return {
      point: [
        start[0] + (end[0] - start[0]) * position - dy * offset,
        start[1] + (end[1] - start[1]) * position + dx * offset
      ],
      rotation
    };
  }

  function incomingBranchOneThirdPoint(nodeId) {
    const incoming = incomingLinkByChildId.get(nodeId);
    if (!incoming) return null;
    const start = incoming.kind === "radial" && incoming.hasArc && incoming.arcPoints?.length
      ? incoming.arcPoints[incoming.arcPoints.length - 1]
      : [incoming.x1, incoming.y1];
    const end = [incoming.x2, incoming.y2];
    const point = [
      end[0] + (start[0] - end[0]) / 3,
      end[1] + (start[1] - end[1]) / 3
    ];
    return point.every(Number.isFinite) ? point : null;
  }

  return { branchLabelAnchor, branchLabelTextPlacement, incomingBranchOneThirdPoint, nodeSymbolStyle };
}
