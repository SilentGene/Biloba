import { arrayMax, arrayMin } from "../../utils/numbers.js";

// Within this many degrees of vertical, a name in the opening of a circular layout reads towards
// the tree (its end nearest the tips) even if it leans a little past upright.
const VERTICAL_TOLERANCE = 10;

// Rotation in degrees of a track name written along the circle at `labelAngle` (radians) in the
// opening next to the tip at `edgeTipAngle`. outsideDirection: +1 when the opening lies at larger
// angles than that tip, -1 when at smaller ones (angles grow clockwise on screen). The name reads
// towards the tree unless that turns it upside down; whether it does is judged at the tip's angle,
// so the name's own offset into the opening does not decide it. When the text stands about
// vertical, as when the opening's edge is a vertical line, it keeps reading towards the tree.
export function radialTrackNameRotation(labelAngle, edgeTipAngle, outsideDirection) {
  const towardTree = -outsideDirection * 90;
  const atTip = (((edgeTipAngle * 180) / Math.PI + towardTree) % 360 + 360) % 360;
  const upsideDown = atTip > 90 + VERTICAL_TOLERANCE && atTip < 270 - VERTICAL_TOLERANCE;
  return (labelAngle * 180) / Math.PI + towardTree + (upsideDown ? 180 : 0);
}

// Heatmap column names.
export function createHeatmapLabelDrawing({
  addContent, createText, drawText, leaves, offsetLabelPoint, positions, radialLayoutScale,
  radialLeafAngularGap, radialTrackPoint, scope, settings
}) {
  // A column or track name in the rectangular layout, its edge nearest the tips at boundaryY
  // (above the tips for "top", below them for "bottom"). `options.rotation` turns the
  // text clockwise from upright, reading upwards: 0 stands it on end along the column, 90 lays it
  // flat. `options.offset` ({ x, y } in pixels, see labelOffset.js) moves it from there.
  function drawAlignedHeatmapColumnName(column, x, boundaryY, position, options) {
    const text = createText(column, [0, 0], {
      fillColor: options.fillColor,
      fontSize: options.fontSize,
      fontWeight: "bold",
      justification: "center"
    });
    const initialBounds = text.bounds;
    const rotation = -90 + (options.rotation || 0);
    const radians = rotation * (Math.PI / 180);
    const rotatePoint = (point) => ({
      x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
      y: point.x * Math.sin(radians) + point.y * Math.cos(radians)
    });
    const rotatedCorners = [
      rotatePoint({ x: initialBounds.left, y: initialBounds.top }),
      rotatePoint({ x: initialBounds.right, y: initialBounds.top }),
      rotatePoint({ x: initialBounds.left, y: initialBounds.bottom }),
      rotatePoint({ x: initialBounds.right, y: initialBounds.bottom })
    ];
    addContent(text);
    if (rotation) text.rotate(rotation, new scope.Point(0, 0));
    const targetEdgeY = position === "bottom"
      ? arrayMin(rotatedCorners.map((corner) => corner.y))
      : arrayMax(rotatedCorners.map((corner) => corner.y));
    // The middle of the edge facing the tips (one corner when the text is slanted) goes over the
    // column.
    const edgeCorners = rotatedCorners.filter((corner) => Math.abs(corner.y - targetEdgeY) < 0.001);
    const anchorX = edgeCorners.reduce((sum, corner) => sum + corner.x, 0) / edgeCorners.length;
    const offsetX = Number(options.offset?.x) || 0;
    const offsetY = Number(options.offset?.y) || 0;
    text.translate(new scope.Point(x - anchorX + offsetX, boundaryY - targetEdgeY + offsetY));
  }

  function radialHeatmapBoundaryAngle(position) {
    const visibleLeaves = leaves.filter((leaf) => !leaf.collapsed && Number.isFinite(positions.get(leaf.id)?.angle));
    if (!visibleLeaves.length) return position === "bottom" ? Math.PI / 2 : -Math.PI / 2;
    const direction = settings.radialClockwise ? 1 : -1;
    const gap = radialLeafAngularGap();
    const firstAngle = positions.get(visibleLeaves[0].id).angle;
    const lastAngle = positions.get(visibleLeaves[visibleLeaves.length - 1].id).angle;
    return position === "bottom"
      ? lastAngle + direction * gap / 2
      : firstAngle - direction * gap / 2;
  }

  // A track's name in the opening of a circular layout, written along the circle at `radius` (in
  // layout units) past the boundary of the first or last tip. Its nearest corner keeps `distance`
  // pixels (default 8) from that boundary, whatever its length and rotation. markHalfWidth: half the
  // on-screen width, round the circle, of the marks drawn on the edge tip (binary symbols have a
  // fixed size and can reach past the boundary), so the gap is kept from them too. `options.offset`
  // then moves it (outward along the radius / round the circle, see labelOffset.js).
  function drawRadialHeatmapColumnName(column, radius, boundaryAngle, position, options) {
    const direction = settings.radialClockwise ? 1 : -1;
    const outsideDirection = position === "bottom" ? direction : -direction;
    const extra = Number.isFinite(options.rotation) ? options.rotation : 0;
    const probe = createText(column, [0, 0], { fontSize: options.fontSize, fontFamily: settings.labelFont, fontWeight: "bold", justification: "center" });
    const { width, height } = probe.bounds;
    probe.remove();
    const radians = extra * (Math.PI / 180);
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    // Half the label's extent round the circle and along the radius.
    const halfAlong = (width * cos + height * sin) / 2;
    const halfAcross = (width * sin + height * cos) / 2;
    // On screen; the layout is drawn scaled around its center.
    const screenRadius = Math.max(radius * radialLayoutScale, 1);
    const edgeOverhang = Math.max(0, (options.markHalfWidth || 0) - (radialLeafAngularGap() / 2) * screenRadius);
    const distance = (Number.isFinite(options.distance) ? options.distance : 8) + edgeOverhang;
    // The label's centre is at angle a past the boundary. Its corner nearest the boundary line is
    // (R - halfAcross)·sin(a) - halfAlong·cos(a) from it; solve that for `distance`.
    const inner = Math.max(screenRadius - halfAcross, 1);
    const hypot = Math.hypot(inner, halfAlong);
    const offsetAngle = Math.atan2(halfAlong, inner) + Math.asin(Math.min(1, distance / hypot));
    const labelAngle = boundaryAngle + outsideDirection * offsetAngle;
    const point = offsetLabelPoint(radialTrackPoint(labelAngle, radius), options.offset);
    const edgeTipAngle = boundaryAngle - outsideDirection * radialLeafAngularGap() / 2;
    const rotation = radialTrackNameRotation(labelAngle, edgeTipAngle, outsideDirection) + extra;
    drawText(column, point, {
      fillColor: options.fillColor,
      fontSize: options.fontSize,
      fontFamily: settings.labelFont,
      fontWeight: "bold",
      justification: "center",
      rotation,
      rotationCenter: point
    });
  }

  return { drawAlignedHeatmapColumnName, drawRadialHeatmapColumnName, radialHeatmapBoundaryAngle };
}
