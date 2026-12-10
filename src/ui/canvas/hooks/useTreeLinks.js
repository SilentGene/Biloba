import { useMemo } from "react";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";
import { pointTowards, roundedCornerMaxRadius, roundedCornerRadius } from "../../../layout/roundedBranches.js";

// The branch segments and node points to draw, and each node's incoming branch
// (incomingLinkByChildId: the first link drawn to that node).
export function useTreeLinks({
  isRectangular, isSlanted, isUnrooted, leafGap, nodePoint, positions, radialArcPointsAlong,
  radialPointAtRadius, radialRadiusForPos, rectPoint, settings, tree, unrootedPoint
}) {
  return useMemo(() => {
    const built = buildTreeLinks({
      isRectangular, isSlanted, isUnrooted, leafGap, nodePoint, positions, radialArcPointsAlong,
      radialPointAtRadius, radialRadiusForPos, rectPoint, settings, tree, unrootedPoint
    });
    const incomingLinkByChildId = new Map();
    built.links.forEach((link) => {
      if (!incomingLinkByChildId.has(link.childId)) incomingLinkByChildId.set(link.childId, link);
    });
    return { ...built, incomingLinkByChildId };
  }, [
    isRectangular, isSlanted, isUnrooted, leafGap, nodePoint, positions, radialArcPointsAlong,
    radialPointAtRadius, radialRadiusForPos, rectPoint, settings, tree, unrootedPoint
  ]);
}

function buildTreeLinks({
  isRectangular, isSlanted, isUnrooted, leafGap, nodePoint, positions, radialArcPointsAlong,
  radialPointAtRadius, radialRadiusForPos, rectPoint, settings, tree, unrootedPoint
}) {
  const links = [];
  const isRounded = isRectangular && settings.rectangularLayoutStyle === "rounded";
  const cornerMaxRadius = roundedCornerMaxRadius(leafGap * (settings.layoutScaleY || 1));

  const nodes = [];

  function pushRadialIncomingLink(parent, child, parentPos, childPos) {
    const parentRadius = radialRadiusForPos(parentPos);
    const childRadius = radialRadiusForPos(childPos);
    const [x1, y1] = radialPointAtRadius(parentRadius, childPos.angle);
    const [x2, y2] = radialPointAtRadius(childRadius, childPos.angle);
    links.push({
      id: `${parent.id}-${child.id}`,
      kind: "radial",
      childId: child.id,
      x1,
      y1,
      x2,
      y2,
      parentRadius,
      startAngle: childPos.angle,
      endAngle: childPos.angle,
      arcPoints: null,
      hasArc: false
    });
  }

  function pushRadialChildArc(node, pos) {
    if (node.children.length < 2) return;
    if (radialRadiusForPos(pos) <= 0.5) return;
    const childAngles = node.children
      .map((child) => positions.get(child.id)?.angle)
      .filter(Number.isFinite)
      .sort((a, b) => settings.radialClockwise ? a - b : b - a);
    if (childAngles.length < 2) return;
    const startAngle = childAngles[0];
    const endAngle = childAngles[childAngles.length - 1];
    if (Math.abs(endAngle - startAngle) <= 0.0001) return;
    const arcPoints = radialArcPointsAlong(pos, startAngle, endAngle);
    const start = arcPoints[0];
    const end = arcPoints[arcPoints.length - 1];
    links.push({
      id: `${node.id}-radial-split`,
      kind: "radial",
      nodeId: node.id,
      x1: start[0],
      y1: start[1],
      x2: end[0],
      y2: end[1],
      parentRadius: radialRadiusForPos(pos),
      startAngle,
      endAngle,
      arcPoints,
      hasArc: true
    });
  }

  function walk(node) {
    const a = positions.get(node.id);
    const [nx, ny] = nodePoint(a);
    nodes.push({ id: node.id, x: nx, y: ny });
    if (isRectangular && node.children.length) {
      const childPoints = node.children.map((child) => {
        const childPos = positions.get(child.id);
        const [childX, childY] = rectPoint(childPos);
        return { child, childX, childY };
      });
      const minY = arrayMin(childPoints.map((point) => point.childY));
      const maxY = arrayMax(childPoints.map((point) => point.childY));
      if (isRounded) {
        // The child branches keep their corner as (x1, y1); `curveStart` is where the curve
        // leaves the parent's line, and the line stops at its outermost children's curves.
        let splitStart = [nx, minY];
        let splitEnd = [nx, maxY];
        const branchLinks = childPoints.map(({ child, childX, childY }) => {
          const link = { id: `${node.id}-${child.id}`, kind: "line", childId: child.id, x1: nx, y1: childY, x2: childX, y2: childY };
          const radius = roundedCornerRadius([nx, ny], [nx, childY], [childX, childY], cornerMaxRadius);
          if (radius) {
            const curveStart = pointTowards([nx, childY], [nx, ny], radius);
            link.corner = { radius, curveStart };
            if (childY === minY) splitStart = curveStart;
            if (childY === maxY) splitEnd = curveStart;
          }
          return link;
        });
        links.push({ id: `${node.id}-split`, kind: "line", nodeId: node.id, x1: splitStart[0], y1: splitStart[1], x2: splitEnd[0], y2: splitEnd[1] });
        branchLinks.forEach((link, index) => {
          links.push(link);
          walk(childPoints[index].child);
        });
        return;
      }
      if (!isSlanted) links.push({ id: `${node.id}-split`, kind: "line", nodeId: node.id, x1: nx, y1: minY, x2: nx, y2: maxY });
      childPoints.forEach(({ child, childX, childY }) => {
        links.push({ id: `${node.id}-${child.id}`, kind: "line", childId: child.id, x1: nx, y1: isSlanted ? ny : childY, x2: childX, y2: childY });
        walk(child);
      });
      return;
    }
    node.children.forEach((child) => {
      const b = positions.get(child.id);
      if (isUnrooted) {
        const [x1, y1] = unrootedPoint(a);
        const [x2, y2] = unrootedPoint(b);
        links.push({ id: `${node.id}-${child.id}`, kind: "line", childId: child.id, x1, y1, x2, y2 });
        walk(child);
        return;
      }
      pushRadialIncomingLink(node, child, a, b);
      walk(child);
    });
    if (!isRectangular && !isUnrooted) pushRadialChildArc(node, a);
  }

  walk(tree);

  return { links, nodes };
}
