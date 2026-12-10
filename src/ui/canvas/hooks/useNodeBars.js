import { useMemo } from "react";
import { nodeBarSpans } from "../../../model/timeTree.js";
import { timeAxisProblem } from "../../../model/timeAxis.js";

// Node bars of a time tree: each node's age interval drawn across the node along its branch.
// `extraAge` is how far the oldest bar reaches past the root (the time axis is lengthened to
// cover it); `bars` are the bars' ends on the canvas.
export function useNodeBars({
  isRectangular, isUnrooted, maxDistance, nodeMeta, nodes, positions, radialInner, radialOuter,
  radialPointAtRadius, rectLeft, rectPoint, rectWidth, settings, timeTree
}) {
  const shown = Boolean(timeTree?.active && settings.showNodeBars && timeTree.intervalKey)
    && !isUnrooted && timeAxisProblem(settings) === null;
  const ages = timeTree?.info?.ages;
  const intervals = shown ? timeTree.intervals : null;
  const includeTips = Boolean(settings.nodeBarTips);

  const spans = useMemo(() => {
    if (!intervals || !ages) return [];
    const shownNodes = nodes.map((node) => {
      const viewNode = nodeMeta.get(node.id)?.node;
      return { id: node.id, isLeaf: Boolean(viewNode && !viewNode.children?.length && !viewNode.collapsed) };
    });
    return nodeBarSpans(shownNodes, {
      intervals,
      ages,
      distanceOf: (id) => positions.get(id)?.distance,
      includeTips
    });
  }, [ages, includeTips, intervals, nodeMeta, nodes, positions]);

  const extraAge = useMemo(() => spans.reduce((most, span) => Math.max(most, -span.from), 0), [spans]);

  const bars = useMemo(() => spans.map((span) => {
    const pos = positions.get(span.id);
    if (isRectangular) {
      return { id: span.id, from: rectPoint({ ...pos, distance: span.from }), to: rectPoint({ ...pos, distance: span.to }) };
    }
    const radius = (distance) => Math.max(0, radialInner + (distance / maxDistance) * radialOuter);
    return { id: span.id, from: radialPointAtRadius(radius(span.from), pos.angle), to: radialPointAtRadius(radius(span.to), pos.angle) };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the point mapping functions change with the layout values listed
  }), [spans, isRectangular, maxDistance, positions, radialInner, radialOuter, rectLeft, rectWidth, settings.layoutScaleX, settings.layoutScaleY, settings.invertTree, settings.radialRotation, settings.radialArc]);

  return { extraAge, nodeBars: shown ? bars : null };
}
