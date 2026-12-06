import paper from "paper/dist/paper-core.js";

// The triangle drawn for a collapsed clade.
export function createCollapsedMarkerDrawing({
  addContent, cladeAnnotations, collapsedDescriptionGeometry, collapsedMarkerPoints, drawText,
  nodeMeta, onNodeMenuAction, scope, settings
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
      ? new paper.Color(0.82, 0.48, 0.17, 0.34)
      : (annotation?.triangleFillColor || new paper.Color(0.45, 0.45, 0.45, 0.22));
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
      text.onMouseDown = (event) => {
        if (event.event?.button === 2) {
          event.event.preventDefault();
          onNodeMenuAction?.("clade-text", nodeMeta.get(node.id)?.node);
        }
      };
    }
  }

  return { drawCollapsedMarker, drawCollapsedTriangle };
}
