import { useMemo } from "react";
import { tipLabelSamplingInfo } from "../../../model/settings.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";

// Label sampling, scale bar, node lookup, and what is hovered, highlighted or selected.
export function useCanvasMeta({
  cladeAnnotations, hoveredLeafId, hoveredNodeId, invertedRectLabelX, isRectangular, isUnrooted,
  layout, leaves, maxDistance, nodeMenu, positions, radialLayoutScale, radialOuter, rectLabelX, rectPoint, rectWidth,
  scaleMenu, selectedTipId, settings, showAllTipLabels, tree, unrootedScale
}) {
  const labelSampling = showAllTipLabels ? null : tipLabelSamplingInfo(leaves.length, layout);

  const visibleLabelEvery = labelSampling?.every || 1;

  // While the scale bar menu is open, a valid value typed in it is shown at once. Without a set
  // value the scale bar picks a power of ten for the zoom (`model/scaleBar.js`).
  const draftScaleBarValue = scaleMenu && String(scaleMenu.draft ?? "").trim() !== "" ? Number(scaleMenu.draft) : NaN;
  const customScaleBarValue = Number.isFinite(draftScaleBarValue) && draftScaleBarValue > 0
    ? draftScaleBarValue
    : Number(settings.scaleBarValue);
  const fixedScaleBarValue = Number.isFinite(customScaleBarValue) && customScaleBarValue > 0 ? customScaleBarValue : null;

  // Drawing pixels per branch length unit at zoom 1, with the layout's scaling factor
  // (`usePointMapping`: rectPoint, radialPointAt, unrootedPoint).
  const horizontalScale = settings.layoutScaleX || 1;
  const scaleBarPixelsPerUnit = isRectangular ? rectWidth * horizontalScale / maxDistance
    : isUnrooted ? unrootedScale * (settings.unrootedStyle === "daylight" ? 1.12 : 1) * horizontalScale
    : radialOuter * radialLayoutScale / maxDistance;

  const rectAlignedLabelX = useMemo(() => {
    if (!isRectangular || !leaves.length) return settings.invertTree ? invertedRectLabelX : rectLabelX;
    const tipXs = leaves
      .map((leaf) => positions.get(leaf.id))
      .filter(Boolean)
      .map((pos) => rectPoint(pos)[0])
      .filter(Number.isFinite);
    if (!tipXs.length) return settings.invertTree ? invertedRectLabelX : rectLabelX;
    const longestTipX = settings.invertTree ? arrayMin(tipXs) : arrayMax(tipXs);
    return longestTipX + (settings.invertTree ? -12 : 12);
  }, [isRectangular, leaves, positions, settings.invertTree, invertedRectLabelX, rectLabelX]);

  const nodeMeta = useMemo(() => {
    const meta = new Map();
    function walkMeta(node) {
      const childSummaries = node.children.map(walkMeta);
      const leafCount = node.children.length ? childSummaries.reduce((sum, item) => sum + item.leafCount, 0) : 1;
      const descendantIds = new Set([node.id]);
      childSummaries.forEach((item) => item.descendantIds.forEach((id) => descendantIds.add(id)));
      const info = { node, leafCount, descendantIds };
      meta.set(node.id, info);
      return info;
    }
    walkMeta(tree);
    return meta;
  }, [tree]);

  const hoveredTargetMeta = hoveredNodeId ? nodeMeta.get(hoveredNodeId) : null;

  const hoveredTriangleMeta = hoveredTargetMeta?.node.collapsed ? hoveredTargetMeta : null;

  const hoveredMeta = hoveredTriangleMeta ? null : hoveredTargetMeta;

  const hoveredLeafMeta = hoveredLeafId ? nodeMeta.get(hoveredLeafId) : null;

  const tooltipMeta = hoveredTargetMeta || hoveredLeafMeta;

  const tooltipIsTip = tooltipMeta ? !tooltipMeta.node.children.length && !tooltipMeta.node.collapsed : false;

  const tooltipTitle = tooltipIsTip ? (tooltipMeta.node.name || tooltipMeta.node.id) : tooltipMeta?.node.id;

  const tooltipCladeName = tooltipMeta
    ? (cladeAnnotations.find((item) => item.nodeId === tooltipMeta.node.id)?.text || "")
    : "";

  const menuMeta = nodeMenu?.nodeId ? nodeMeta.get(nodeMenu.nodeId) : null;

  const menuTitle = menuMeta
    ? (menuMeta.node.collapsed
      ? (cladeAnnotations.find((item) => item.nodeId === menuMeta.node.id)?.text || "")
      : (!menuMeta.node.children.length ? (menuMeta.node.name || menuMeta.node.id) : menuMeta.node.id))
    : "";

  const highlightedIds = hoveredMeta?.descendantIds || null;

  const highlightedLeafIds = useMemo(() => (highlightedIds
    ? new Set(leaves.filter((leaf) => highlightedIds.has(leaf.id)).map((leaf) => leaf.id))
    : new Set(hoveredLeafId ? [hoveredLeafId] : [])), [highlightedIds, hoveredLeafId, leaves]);

  const selectedTipIds = useMemo(() => (selectedTipId ? new Set([selectedTipId]) : new Set()), [selectedTipId]);

  return {
    highlightedIds, highlightedLeafIds, hoveredMeta, hoveredTriangleMeta, menuMeta, menuTitle,
    nodeMeta, rectAlignedLabelX, fixedScaleBarValue, scaleBarPixelsPerUnit, selectedTipIds, tooltipCladeName,
    tooltipIsTip, tooltipMeta, tooltipTitle, visibleLabelEvery
  };
}
