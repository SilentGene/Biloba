import { labelRuns } from "../../../model/labelMarkup.js";
import { labelTextFromStyle } from "../../../model/styles.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";

// Where leaf labels and dataset tracks start, and clade label bounds.
export function useLeafLabelLayout({
  cx, cy, highlightedIds, hoveredMeta, incomingLinkByChildId, isRectangular, isUnrooted, labelRadius,
  labelStyleForNode, leaves, maxDistance, positions, radialDirection, radialPoint, radialPointAtRadius,
  rectAlignedLabelX, rectPoint, selectedTipId, settings, unrootedPoint, unrootedScale,
  visibleLabelEvery
}) {
  function leafLabelGeometry(leaf) {
    const labelStyle = labelStyleForNode(leaf.id, "tip");
    // `label` is the text as read; `runs` splits it where <i>…</i> markup switches to italics.
    const runs = labelRuns(labelTextFromStyle(labelStyle, leaf.name || leaf.id));
    const label = runs.map((run) => run.text).join("");
    const labelSize = labelStyle?.size ?? settings.labelSize * (labelStyle?.sizeFactor || 1);
    const width = Math.max(36, label.length * labelSize * 0.58);
    const pos = positions.get(leaf.id);
    const guideOffset = 4;
    if (isRectangular) {
      const [x, y] = rectPoint(pos);
      const labelX = settings.invertTree
        ? (settings.alignTips ? rectAlignedLabelX - settings.labelShift : x - 14 - settings.labelShift)
        : (settings.alignTips ? rectAlignedLabelX + settings.labelShift : x + 14 + settings.labelShift);
      const textLeft = settings.invertTree ? labelX - width : labelX;
      const textRight = settings.invertTree ? labelX : labelX + width;
      return {
        leaf,
        label,
        runs,
        labelSize,
        textPoint: [labelX, y + labelSize / 3],
        guideFrom: [x + (settings.invertTree ? -guideOffset : guideOffset), y],
        guideTo: [labelX + (settings.invertTree ? 8 : -8), y],
        box: { left: textLeft, top: y - labelSize, right: textRight, bottom: y + labelSize },
        labelSegment: [[textLeft, y], [textRight, y]],
        rotation: 0,
        justification: settings.invertTree ? "right" : "left"
      };
    }
    if (isUnrooted) {
      const [tipX, tipY] = unrootedPoint(pos);
      const incoming = incomingLinkByChildId.get(leaf.id);
      const dx = incoming ? incoming.x2 - incoming.x1 : tipX - cx;
      const dy = incoming ? incoming.y2 - incoming.y1 : tipY - cy;
      const length = Math.hypot(dx, dy) || 1;
      const dirX = dx / length;
      const dirY = dy / length;
      const angle = Math.atan2(dirY, dirX);
      const styleScale = settings.unrootedStyle === "daylight" ? 1.12 : 1;
      const remainingBranchLength = Math.max(0, maxDistance - (pos.distance || 0));
      const alignedOffset = remainingBranchLength * unrootedScale * styleScale * Math.abs(settings.layoutScaleX || 1);
      const labelOffset = (settings.alignTips ? alignedOffset : 0) + 18 + settings.labelShift;
      const x = tipX + dirX * labelOffset;
      const y = tipY + dirY * labelOffset;
      const flip = dirX < 0;
      return {
        leaf,
        label,
        runs,
        labelSize,
        textPoint: [x, y + labelSize / 3],
        guideFrom: [tipX + dirX * guideOffset, tipY + dirY * guideOffset],
        guideTo: [x, y],
        box: { left: x - width, top: y - labelSize * 2, right: x + width, bottom: y + labelSize * 2 },
        labelSegment: flip
          ? [[x + dirX * width, y + dirY * width], [x, y]]
          : [[x, y], [x + dirX * width, y + dirY * width]],
        rotation: (angle * 180) / Math.PI,
        flip,
        justification: flip ? "right" : "left"
      };
    }
    const [tipX, tipY] = radialPoint(pos, 0);
    const [x, y] = settings.alignTips
      ? radialPointAtRadius(labelRadius + settings.labelShift, pos.angle)
      : radialPoint(pos, 4 + settings.labelShift);
    const [dirX, dirY] = radialDirection([x, y]);
    const labelAngle = Math.atan2(dirY, dirX);
    const flip = dirX < 0;
    return {
      leaf,
      label,
      runs,
      labelSize,
      textPoint: [x, y + labelSize / 3],
      guideFrom: [tipX + dirX * guideOffset, tipY + dirY * guideOffset],
      guideTo: [x, y],
      box: { left: x - width, top: y - width, right: x + width, bottom: y + width },
      labelSegment: flip
        ? [[x + dirX * width, y + dirY * width], [x, y]]
        : [[x, y], [x + dirX * width, y + dirY * width]],
      rotation: (labelAngle * 180) / Math.PI,
      flip,
      justification: flip ? "right" : "left"
    };
  }

  const leafLabelTargets = settings.showLabels
    ? leaves.map((leaf, index) => (!leaf.collapsed && (index % visibleLabelEvery === 0 || leaf.id === selectedTipId) ? leafLabelGeometry(leaf) : null)).filter(Boolean)
    : [];

  const rectDatasetStartX = isRectangular && !settings.invertTree && leafLabelTargets.length
    ? arrayMax(leafLabelTargets.map((target) => target.box.right)) + 12
    : 748;

  function cladeLabelBounds() {
    if (!hoveredMeta || !leafLabelTargets.length) return null;
    const targets = leafLabelTargets.filter((target) => highlightedIds?.has(target.leaf.id));
    if (!targets.length) return null;
    const textTopOffset = settings.labelSize * 0.95;
    const textBottomOffset = settings.labelSize * 0.28;
    const left = arrayMin(targets.map((target) => Math.min(target.textPoint[0], target.guideFrom[0], target.guideTo[0])));
    const top = arrayMin(targets.map((target) => Math.min(target.textPoint[1] - textTopOffset, target.guideFrom[1], target.guideTo[1])));
    const right = arrayMax(targets.map((target) => Math.max(target.textPoint[0], target.guideFrom[0], target.guideTo[0])));
    const bottom = arrayMax(targets.map((target) => Math.max(target.textPoint[1] + textBottomOffset, target.guideFrom[1], target.guideTo[1])));
    const padX = 6;
    const padY = 1;
    return { left: left - padX, top: top - padY, right: right + padX, bottom: bottom + padY };
  }

  return { cladeLabelBounds, leafLabelGeometry, leafLabelTargets, rectDatasetStartX };
}
