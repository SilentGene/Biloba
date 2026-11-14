import { polar } from "../../layout/radial.js";
import { arrayMin } from "../../utils/numbers.js";

// Rings, sectors and angles used by datasets in circular layouts.
export function createRadialTrackGeometry({
  addContent, cx, cy, datasetTrackBaseRadius, leaves, positions, radialLayoutScale, scope, settings,
  transformAroundCenter
}) {
  function radialTrackRadius(slot, offset = settings.ringGap / 2) {
    return datasetTrackBaseRadius + slot * settings.ringGap + offset;
  }

  function radialTrackRadiusAtOffset(trackOffset, offset = settings.ringGap / 2) {
    return datasetTrackBaseRadius + trackOffset + offset;
  }

  function radialTrackPoint(angle, radius) {
    return transformAroundCenter(
      polar(cx, cy, radius, angle),
      0,
      radialLayoutScale,
      radialLayoutScale
    );
  }

  function drawRadialProjectedCell(centerAngle, centerRadius, metrics, fillColor, options = {}) {
    const halfAngle = options.halfAngle ?? Math.max(0.0001, metrics.height / Math.max(centerRadius, 1) / 2);
    const innerRadius = options.innerRadius ?? Math.max(0, centerRadius - metrics.width / 2);
    const outerRadius = options.outerRadius ?? Math.max(innerRadius + 0.1, centerRadius + metrics.width / 2);
    const startAngle = centerAngle - halfAngle;
    const endAngle = centerAngle + halfAngle;
    const cornerSize = metrics.shape === "rectangle_rounded"
      ? Math.min(4, Math.min(metrics.width, metrics.height) / 3, (outerRadius - innerRadius) / 2)
      : 0;
    if (cornerSize > 0 && innerRadius > cornerSize) {
      const outerA = cornerSize / outerRadius;
      const innerA = cornerSize / innerRadius;
      const rounded = new scope.Path();
      const add = (angle, radius) => rounded.add(new scope.Point(radialTrackPoint(angle, radius)));
      const steps = 6;
      const corner = (centerAngle, centerRadius, dAngle, angleOf, radiusOf) => {
        for (let index = 0; index <= steps; index += 1) {
          const t = (Math.PI / 2) * (index / steps);
          add(centerAngle + angleOf(Math.cos(t), Math.sin(t)) * dAngle, centerRadius + radiusOf(Math.cos(t), Math.sin(t)) * cornerSize);
        }
      };
      const arc = (from, to, radius) => {
        const count = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 72)));
        for (let index = 1; index < count; index += 1) add(from + ((to - from) * index) / count, radius);
      };
      corner(startAngle + outerA, outerRadius - cornerSize, outerA, (c) => -c, (_, s) => s);
      arc(startAngle + outerA, endAngle - outerA, outerRadius);
      corner(endAngle - outerA, outerRadius - cornerSize, outerA, (_, s) => s, (c) => c);
      corner(endAngle - innerA, innerRadius + cornerSize, innerA, (c) => c, (_, s) => -s);
      arc(endAngle - innerA, startAngle + innerA, innerRadius);
      corner(startAngle + innerA, innerRadius + cornerSize, innerA, (_, s) => -s, (c) => -c);
      rounded.closed = true;
      rounded.fillColor = fillColor;
      rounded.strokeColor = metrics.borderWidth > 0 ? metrics.borderColor : null;
      rounded.strokeWidth = metrics.borderWidth;
      addContent(rounded);
      return;
    }
    const innerStart = radialTrackPoint(startAngle, innerRadius);
    const innerEnd = radialTrackPoint(endAngle, innerRadius);
    const outerEnd = radialTrackPoint(endAngle, outerRadius);
    const outerStart = radialTrackPoint(startAngle, outerRadius);
    const innerMid = radialTrackPoint((startAngle + endAngle) / 2, innerRadius);
    const outerMid = radialTrackPoint((startAngle + endAngle) / 2, outerRadius);
    const cell = new scope.Path();
    cell.moveTo(new scope.Point(innerStart));
    cell.arcTo(new scope.Point(innerMid), new scope.Point(innerEnd));
    cell.lineTo(new scope.Point(outerEnd));
    cell.arcTo(new scope.Point(outerMid), new scope.Point(outerStart));
    cell.closePath();
    cell.fillColor = fillColor;
    cell.strokeColor = metrics.borderWidth > 0 ? metrics.borderColor : null;
    cell.strokeWidth = metrics.borderWidth;
    addContent(cell);
  }

  function drawRadialAnnularSector(startAngle, endAngle, innerRadius, outerRadius, fillColor) {
    const delta = endAngle - startAngle;
    const steps = Math.max(8, Math.ceil(Math.abs(delta) / (Math.PI / 90)));
    const path = new scope.Path();
    for (let index = 0; index <= steps; index++) {
      const angle = startAngle + (delta * index) / steps;
      path.add(new scope.Point(radialTrackPoint(angle, innerRadius)));
    }
    for (let index = steps; index >= 0; index--) {
      const angle = startAngle + (delta * index) / steps;
      path.add(new scope.Point(radialTrackPoint(angle, outerRadius)));
    }
    path.closed = true;
    path.fillColor = fillColor;
    path.strokeColor = null;
    addContent(path);
  }

  function unscaledRadiusFromPoint(point) {
    const scale = radialLayoutScale;
    return Math.hypot(point[0] - cx, point[1] - cy) / scale;
  }

  function normalizeRadians(angle) {
    const full = Math.PI * 2;
    return ((angle % full) + full) % full;
  }

  function radialLeafAngularGap() {
    const angles = leaves
      .map((leaf) => positions.get(leaf.id)?.angle)
      .filter(Number.isFinite)
      .map(normalizeRadians)
      .sort((a, b) => a - b);
    if (angles.length < 2) return Math.PI / 36;
    const gaps = angles.slice(1).map((angle, index) => angle - angles[index]).filter((gap) => gap > 0.000001);
    if (Math.abs(settings.radialArc || 0) >= 300) {
      const wrapGap = angles[0] + Math.PI * 2 - angles[angles.length - 1];
      if (wrapGap > 0.000001) gaps.push(wrapGap);
    }
    return Math.max(Math.min(arrayMin(gaps), Math.PI / 24), Math.PI / 180);
  }

  function drawRadialRing(radius, options = {}) {
    const ring = new scope.Path();
    const steps = 144;
    for (let index = 0; index < steps; index += 1) {
      const angle = (Math.PI * 2 * index) / steps;
      ring.add(new scope.Point(transformAroundCenter(
        polar(cx, cy, radius, angle),
        0,
        radialLayoutScale,
        radialLayoutScale
      )));
    }
    ring.closed = true;
    ring.strokeColor = options.strokeColor || "#000000";
    ring.strokeWidth = options.strokeWidth ?? settings.branchWidth;
    ring.opacity = options.opacity ?? 0.92;
    ring.dashArray = options.dashArray;
    return addContent(ring);
  }

  // The angles of all tips, sorted, and the usual angle between two neighbours.
  function sortedLeafAngles() {
    const all = leaves
      .map((leaf) => ({ id: leaf.id, angle: positions.get(leaf.id)?.angle }))
      .filter((item) => Number.isFinite(item.angle))
      .map((item) => ({ id: item.id, angle: normalizeRadians(item.angle) }))
      .sort((a, b) => a.angle - b.angle);
    const gaps = all.slice(1).map((item, index) => item.angle - all[index].angle).filter((gap) => gap > 0.000001).sort((a, b) => a - b);
    const typical = gaps.length ? gaps[Math.floor(gaps.length / 2)] : Math.PI / 36;
    return { all, typical };
  }

  // The angular range of a clade: its outermost tips plus half the distance to the tip next to it
  // on each side, so a range never reaches over a neighbouring branch. memberIds names every tip of
  // the clade (targets can be a sample of them when labels are thinned out).
  function radialAnglesForTargets(targets, memberIds = null) {
    const { all, typical } = sortedLeafAngles();
    const ids = memberIds || new Set(targets.map((target) => target.leaf.id));
    const members = all.filter((item) => ids.has(item.id));
    const angles = members.map((item) => item.angle);
    if (!angles.length) return null;
    const full = Math.PI * 2;
    // Half the distance from `from` to its neighbour `other`; a distance far above the usual one is
    // the opening of an arc, not a neighbour.
    const halfGap = (distance) => {
      const gap = ((distance % full) + full) % full || full;
      return (gap > typical * 2.5 ? typical : gap) / 2;
    };
    const neighbourPad = (index, step) => {
      const own = all[index];
      const other = all[(index + step + all.length) % all.length];
      if (!other || other === own || ids.has(other.id)) return typical / 2;
      return halfGap(step > 0 ? other.angle - own.angle : own.angle - other.angle);
    };
    const startLeaf = (angle) => all.findIndex((item) => item.angle === angle && ids.has(item.id));
    if (angles.length === 1) {
      const index = startLeaf(angles[0]);
      return { start: angles[0] - neighbourPad(index, -1), end: angles[0] + neighbourPad(index, 1), mid: angles[0] };
    }
    let largestGap = -Infinity;
    let largestGapIndex = 0;
    angles.forEach((angle, index) => {
      const next = index === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[index + 1];
      const gap = next - angle;
      if (gap > largestGap) {
        largestGap = gap;
        largestGapIndex = index;
      }
    });
    const startIndex = (largestGapIndex + 1) % angles.length;
    let start = angles[startIndex];
    let end = angles[largestGapIndex];
    const startPad = neighbourPad(startLeaf(start), -1);
    const endPad = neighbourPad(startLeaf(end), 1);
    if (end < start) end += Math.PI * 2;
    start -= startPad;
    end += endPad;
    return { start, end, mid: start + (end - start) / 2 };
  }

  return {
    drawRadialAnnularSector, drawRadialProjectedCell, drawRadialRing, radialAnglesForTargets,
    radialLeafAngularGap, radialTrackPoint, radialTrackRadiusAtOffset, unscaledRadiusFromPoint
  };
}
