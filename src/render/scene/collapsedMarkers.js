import { Color } from "../canvas/shapes.js";

// The triangle drawn for a collapsed clade.
// `texts` collects the drawn descriptions with their nodes, for right-clicks on them.
export function createCollapsedMarkerDrawing({
  addContent, cladeAnnotations, collapsedDescriptionGeometry, collapsedMarkerPoints, drawText,
  scope, settings, texts
}) {
  // The triangle itself; the hover pass draws it again with `hovered` set.
  function drawCollapsedTriangle(node, hovered = false) {
    const points = collapsedMarkerPoints(node);
    if (!points) return false;
    const marker = new scope.Path();
    points.forEach((point) => marker.add(new scope.Point(point)));
    marker.closed = true;
    const annotation = cladeAnnotations.find((item) => item.nodeId === node.id);
    marker.fillColor = hovered
      ? new Color(0.82, 0.48, 0.17, 0.34)
      : (annotation?.triangleFillColor || new Color(0.45, 0.45, 0.45, 0.22));
    const borderWidth = annotation?.triangleBorderWidth ?? Math.max(settings.branchWidth, 1);
    marker.strokeColor = hovered ? "#d07b2c" : (annotation?.triangleBorderColor || settings.branchColor);
    marker.strokeWidth = hovered ? Math.max(borderWidth + 0.8, 1.6) : borderWidth;
    marker.opacity = 0.95;
    addContent(marker);
    return true;
  }

  // `mark` records which scene items the triangle became, so hovering can swap it.
  function drawCollapsedMarker(node, mark = (key, draw) => draw()) {
    if (!mark(`marker:${node.id}`, () => drawCollapsedTriangle(node))) return;
    const description = collapsedDescriptionGeometry(node);
    if (description) {
      const { annotation, justification, point, rotation } = description;
      const text = drawText(annotation.text, point, {
        fillColor: annotation.color, fontSize: annotation.fontSize,
        fontWeight: annotation.bold ? "bold" : "normal",
        fontStyle: annotation.italic ? "italic" : "normal",
        justification, rotation
      });
      texts.push({ nodeId: node.id, text });
    }
  }

  return { drawCollapsedMarker, drawCollapsedTriangle };
}
