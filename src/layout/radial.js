import { arrayMax, arrayMin, coerceNumber } from "../utils/numbers.js";
import { defaultSettings } from "../model/settings.js";

// Ready-made shapes of the circular layout. The rotation is the direction of the arc's middle
// (0° = right, growing clockwise), so the tips spread half the arc to either side of it.
export const radialVariants = {
  normal: {
    radialRotation: defaultSettings.radialRotation,
    radialArc: defaultSettings.radialArc,
    radialClockwise: defaultSettings.radialClockwise
  },
  // The upper half, tips from left to right.
  semicircle: { radialRotation: -90, radialArc: 180, radialClockwise: true },
  // All but the upper right quarter, tips from the top counterclockwise to the right.
  threeQuarter: { radialRotation: -225, radialArc: 270, radialClockwise: false }
};

// The variant is not a setting of its own: the arc tells it, also after the shape was turned.
export function radialVariantOf(settings) {
  const arc = coerceNumber(settings.radialArc, defaultSettings.radialArc);
  if (arc === radialVariants.semicircle.radialArc) return "semicircle";
  if (arc === radialVariants.threeQuarter.radialArc) return "threeQuarter";
  return "normal";
}

export function assignPolar(root, settings = defaultSettings) {
  const leaves = [];
  const positions = new Map();
  const distances = new Map();
  const leafSlots = new Map();
  const arc = Math.max(10, Math.min(360, coerceNumber(settings.radialArc, 350))) * (Math.PI / 180);
  const rotation = coerceNumber(settings.radialRotation, 40) * (Math.PI / 180);
  const direction = settings.radialClockwise ? 1 : -1;
  let cursor = 0;

  function walkLeaves(node, distance = 0) {
    distances.set(node.id, distance);
    if (!node.children.length) {
      const span = node.collapsed ? 2 : 1;
      const leafIndex = cursor + (span - 1) / 2;
      cursor += span;
      leaves.push(node);
      leafSlots.set(node.id, { leafIndex, span });
      return;
    }
    node.children.forEach((child) => walkLeaves(child, distance + Math.max(child.length, 0.000001)));
  }

  function place(node, depth = 0) {
    if (!node.children.length) {
      const slot = leafSlots.get(node.id) || { leafIndex: 0, span: 1 };
      const fraction = cursor <= 1 ? 0 : slot.leafIndex / Math.max(cursor - 1, 1);
      const angle = rotation + direction * (fraction * arc - arc / 2);
      positions.set(node.id, {
        angle,
        depth,
        distance: distances.get(node.id) || 0,
        leafIndex: slot.leafIndex,
        slotSpan: slot.span,
        slotCount: Math.max(cursor, 1)
      });
      return angle;
    }
    const angles = node.children.map((child) => place(child, depth + 1));
    const angle = angles.reduce((sum, value) => sum + value, 0) / angles.length;
    positions.set(node.id, { angle, depth, distance: distances.get(node.id) || 0 });
    return angle;
  }

  walkLeaves(root);
  place(root);
  return { leaves, positions };
}

export function assignUnrooted(root) {
  const leaves = [];
  const positions = new Map();
  const leafCounts = new Map();
  const branchLengths = [];

  function countLeaves(node) {
    if (!node.children.length) {
      leafCounts.set(node.id, 1);
      branchLengths.push(Math.max(node.length, 0));
      return 1;
    }
    const total = node.children.reduce((sum, child) => sum + countLeaves(child), 0);
    leafCounts.set(node.id, total);
    branchLengths.push(Math.max(node.length, 0));
    return total;
  }

  countLeaves(root);
  const positiveLengths = branchLengths.filter((length) => length > 0);
  const maxLength = Math.max(arrayMax(positiveLengths), 0.000001);
  const minStep = maxLength * 0.035;

  function place(node, x, y, startAngle, endAngle, depth = 0, distance = 0) {
    const angle = (startAngle + endAngle) / 2;
    positions.set(node.id, { x, y, angle, depth, distance });
    if (!node.children.length) {
      leaves.push(node);
      return;
    }

    let cursor = startAngle;
    const totalLeaves = Math.max(leafCounts.get(node.id) || 1, 1);
    node.children.forEach((child) => {
      const childLeaves = leafCounts.get(child.id) || 1;
      const span = ((endAngle - startAngle) * childLeaves) / totalLeaves;
      const childStart = cursor;
      const childEnd = cursor + span;
      const childAngle = (childStart + childEnd) / 2;
      const step = Math.max(Math.max(child.length, 0), minStep);
      const childX = x + Math.cos(childAngle) * step;
      const childY = y + Math.sin(childAngle) * step;
      place(child, childX, childY, childStart, childEnd, depth + 1, distance + Math.max(child.length, 0));
      cursor += span;
    });
  }

  place(root, 0, 0, -Math.PI, Math.PI);
  return { leaves, positions };
}

export function polar(cx, cy, radius, angle) {
  return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
}

// The smallest angle between neighbouring leaves of a circular layout, in radians: the width a
// leaf's cell, strip end or bar may take without covering its neighbours. At most 7.5°, so a few
// leaves do not get huge cells. There is no lower limit: on a tree with thousands of leaves the
// gap is a small fraction of a degree, and a larger value made neighbouring cells overlap.
export function radialLeafAngularGap(angles, radialArc) {
  const full = Math.PI * 2;
  const sorted = angles
    .filter(Number.isFinite)
    .map((angle) => ((angle % full) + full) % full)
    .sort((a, b) => a - b);
  if (sorted.length < 2) return Math.PI / 36;
  const gaps = sorted.slice(1).map((angle, index) => angle - sorted[index]).filter((gap) => gap > 0.000001);
  if (Math.abs(radialArc || 0) >= 300) {
    const wrapGap = sorted[0] + full - sorted[sorted.length - 1];
    if (wrapGap > 0.000001) gaps.push(wrapGap);
  }
  return gaps.length ? Math.min(arrayMin(gaps), Math.PI / 24) : Math.PI / 36;
}