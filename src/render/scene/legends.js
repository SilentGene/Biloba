import { isLegendLine, legendDimensions, normalizeLegend } from "../../model/legends.js";

// Legend groups drawn over the canvas.
export function createLegendDrawing({ createLine, createText, legendGroup, legends, scope }) {
  function drawLegendSymbol(legend, entry, center) {
    const radius = legend.symbolSize / 2;
    if (isLegendLine(entry.shape)) {
      if (entry.strokeWidth <= 0) return;
      legendGroup.addChild(createLine([center[0] - radius, center[1]], [center[0] + radius, center[1]], {
        strokeColor: entry.fillColor, strokeWidth: entry.strokeWidth, strokeCap: "butt", opacity: 1,
        // Three dashes that fill the symbol's width from end to end.
        dashArray: entry.shape === "dashed_line" ? [legend.symbolSize * 0.24, legend.symbolSize * 0.14] : undefined
      }));
      return;
    }
    let symbol;
    if (entry.shape === "circle") {
      symbol = new scope.Path.Circle({ center, radius });
    } else if (entry.shape === "triangle") {
      symbol = new scope.Path.RegularPolygon({ center, sides: 3, radius: radius * 1.14 });
    } else if (entry.shape === "diamond") {
      symbol = new scope.Path.Rectangle({ center, size: [legend.symbolSize * 0.78, legend.symbolSize * 0.78] });
      symbol.rotate(45);
    } else if (entry.shape === "star") {
      symbol = new scope.Path();
      for (let pointIndex = 0; pointIndex < 10; pointIndex += 1) {
        const angle = -Math.PI / 2 + pointIndex * Math.PI / 5;
        const pointRadius = pointIndex % 2 === 0 ? radius : radius * 0.43;
        symbol.add(new scope.Point(center[0] + Math.cos(angle) * pointRadius, center[1] + Math.sin(angle) * pointRadius));
      }
      symbol.closed = true;
    } else {
      symbol = new scope.Path.Rectangle({ center, size: [legend.symbolSize, legend.symbolSize] });
    }
    symbol.fillColor = entry.fillColor;
    symbol.strokeColor = entry.strokeWidth > 0 ? entry.strokeColor : null;
    symbol.strokeWidth = entry.strokeWidth;
    legendGroup.addChild(symbol);
  }

  function drawLegends() {
    legends.forEach((sourceLegend) => {
      const legend = normalizeLegend(sourceLegend);
      const metrics = legendDimensions(legend);
      const background = new scope.Path.Rectangle({
        point: [legend.x, legend.y],
        size: [metrics.width, metrics.height],
        radius: 3,
        fillColor: legend.showBackground ? legend.backgroundColor : null,
        strokeColor: legend.showBorder && legend.borderWidth > 0 ? legend.borderColor : null,
        strokeWidth: legend.showBorder ? legend.borderWidth : 0
      });
      legendGroup.addChild(background);
      if (legend.showTitle) {
        const titleBaseline = legend.y + metrics.padding + legend.titleSize;
        legendGroup.addChild(createText(legend.title, [legend.x + metrics.padding, titleBaseline], {
          fillColor: legend.titleColor,
          fontSize: legend.titleSize,
          fontWeight: "bold"
        }));
      }
      const dividerY = legend.y + metrics.padding + metrics.titleHeight + 2;
      if (legend.showTitle && legend.showDivider) {
        const divider = createLine(
          [legend.x + metrics.padding, dividerY],
          [legend.x + metrics.width - metrics.padding, dividerY],
          { strokeColor: legend.borderColor, strokeWidth: Math.max(0.75, legend.borderWidth), opacity: 1 }
        );
        legendGroup.addChild(divider);
      }
      const firstCenterY = legend.y + metrics.padding + metrics.titleHeight + metrics.dividerGap + metrics.itemHeight / 2;
      legend.entries.forEach((entry, entryIndex) => {
        const centerY = firstCenterY + entryIndex * metrics.rowHeight;
        const symbolCenter = [legend.x + metrics.padding + legend.symbolSize / 2, centerY];
        drawLegendSymbol(legend, entry, symbolCenter);
        legendGroup.addChild(createText(entry.label, [legend.x + metrics.padding + legend.symbolSize + 12, centerY + legend.textSize * 0.34], {
          fillColor: legend.textColor,
          fontSize: legend.textSize
        }));
      });
    });
  }

  return { drawLegends };
}
