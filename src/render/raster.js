import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./canvasSize.js";
import { t } from "../i18nCore.js";
import { withDpi } from "./imageDpi.js";

// The width of exported PNG and JPG images in px; the height follows from the drawing.
export const EXPORT_IMAGE_WIDTH = 3000;

// The largest canvas browsers can turn into an image (and the longest side a JPG can have).
const MAX_IMAGE_SIDE = 65500;
const MAX_IMAGE_AREA = 16384 * 16384;

export function svgSize(svg) {
  const width = Number.parseFloat(svg.match(/\bwidth="([^"]+)"/)?.[1]);
  const height = Number.parseFloat(svg.match(/\bheight="([^"]+)"/)?.[1]);
  return {
    width: Number.isFinite(width) ? Math.max(1, Math.ceil(width)) : CANVAS_WIDTH,
    height: Number.isFinite(height) ? Math.max(1, Math.ceil(height)) : CANVAS_HEIGHT
  };
}

/**
 * The size in px of an image of the given width that keeps the drawing's proportions. Very long
 * drawings, which would be too large for an image at that width, get the largest size that works.
 */
export function rasterSize(size, targetWidth = EXPORT_IMAGE_WIDTH) {
  const scale = Math.min(
    targetWidth / size.width,
    MAX_IMAGE_SIDE / size.width,
    MAX_IMAGE_SIDE / size.height,
    Math.sqrt(MAX_IMAGE_AREA / (size.width * size.height))
  );
  // Rounding up could go over the area limit.
  const height = size.height * scale;
  const limited = scale < targetWidth / size.width;
  return {
    width: Math.max(1, limited ? Math.floor(size.width * scale) : Math.round(targetWidth)),
    height: Math.max(1, limited ? Math.floor(height) : Math.round(height))
  };
}

// width: the image width in px (the drawing is scaled to it).
export function rasterizeSvg(svg, format, { width: targetWidth = null } = {}) {
  return new Promise((resolve, reject) => {
    const { width, height } = rasterSize(svgSize(svg), targetWidth ?? EXPORT_IMAGE_WIDTH);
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
      resolve(withDpi(canvas.toDataURL(`image/${format === "jpg" ? "jpeg" : "png"}`, 0.96)));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t("Could not rasterize SVG export")));
    };
    image.src = url;
  });
}
