import { rememberLineBounds } from "./itemBounds.js";

// Node bars (see ui/canvas/hooks/useNodeBars.js): a filled bar across each node from the older to
// the younger end of its age interval, or an error bar (a line with end caps) in the border color.
export function createNodeBarDrawing({ addContent, scope, settings }) {
  function drawNodeBars(bars) {
    if (!bars?.length) return;
    const thickness = Math.max(0, Number(settings.nodeBarThickness) || 0);
    const borderWidth = Math.max(0, Number(settings.nodeBarBorderWidth) || 0);
    const opacity = Math.min(1, Math.max(0, Number(settings.nodeBarOpacity ?? 1)));
    const errorBar = settings.nodeBarStyle === "error-bar";
    const fillColor = new scope.Color(settings.nodeBarColor || "#336633");
    bars.forEach(({ from, to }) => {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const length = Math.hypot(dx, dy);
      if (!(length > 0.01)) return;
      // Across the bar, half its thickness.
      const nx = (-dy / length) * (thickness / 2);
      const ny = (dx / length) * (thickness / 2);
      if (errorBar) {
        const lineWidth = borderWidth || 1;
        const segments = [
          [from, to],
          [[from[0] - nx, from[1] - ny], [from[0] + nx, from[1] + ny]],
          [[to[0] - nx, to[1] - ny], [to[0] + nx, to[1] + ny]]
        ];
        segments.forEach(([start, end]) => {
          const line = new scope.Path({ segments: [start, end], insert: false });
          line.strokeColor = settings.nodeBarBorderColor || settings.nodeBarColor;
          line.strokeWidth = lineWidth;
          line.strokeCap = "butt";
          line.opacity = opacity;
          rememberLineBounds(line, start, end, lineWidth);
          addContent(line);
        });
        return;
      }
      const bar = new scope.Path({
        segments: [
          [from[0] + nx, from[1] + ny], [to[0] + nx, to[1] + ny],
          [to[0] - nx, to[1] - ny], [from[0] - nx, from[1] - ny]
        ],
        insert: false
      });
      bar.closed = true;
      bar.fillColor = fillColor;
      if (borderWidth > 0) {
        bar.strokeColor = settings.nodeBarBorderColor;
        bar.strokeWidth = borderWidth;
      }
      bar.opacity = opacity;
      rememberLineBounds(bar, from, to, thickness + borderWidth);
      addContent(bar);
    });
  }

  return { drawNodeBars };
}
