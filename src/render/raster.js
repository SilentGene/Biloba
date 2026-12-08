import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./canvasSize.js";
import { t } from "../i18nCore.js";

export function svgSize(svg) {
  const width = Number.parseFloat(svg.match(/\bwidth="([^"]+)"/)?.[1]);
  const height = Number.parseFloat(svg.match(/\bheight="([^"]+)"/)?.[1]);
  return {
    width: Number.isFinite(width) ? Math.max(1, Math.ceil(width)) : CANVAS_WIDTH,
    height: Number.isFinite(height) ? Math.max(1, Math.ceil(height)) : CANVAS_HEIGHT
  };
}

// width: the image width in px (the drawing is scaled to it); by default the SVG's own size.
export function rasterizeSvg(svg, format, { width: targetWidth = null } = {}) {
  return new Promise((resolve, reject) => {
    const size = svgSize(svg);
    const scale = targetWidth ? targetWidth / size.width : 1;
    const width = Math.max(1, Math.round(size.width * scale));
    const height = Math.max(1, Math.round(size.height * scale));
    const image = new Image();
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error(t("Could not create export canvas")));
        return;
      }
      if (format === "jpg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(`image/${format === "jpg" ? "jpeg" : "png"}`, 0.96));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t("Could not rasterize SVG export")));
    };
    image.src = url;
  });
}
