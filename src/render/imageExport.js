import { svgToPdfBytes } from "./pdf.js";
import { bytesToBase64 } from "./pdfBytes.js";
import { rasterizeSvg } from "./raster.js";

export const imageFormats = ["svg", "png", "jpg", "pdf"];

/** The image format a file name asks for (jpeg → jpg), or null. */
export function imageFormatOfPath(path) {
  const extension = String(path || "").split(/[\\/]/).pop().split(".").pop().toLowerCase();
  const format = extension === "jpeg" ? "jpg" : extension;
  return imageFormats.includes(format) ? format : null;
}

/**
 * The drawing's SVG as a file of the given format, as the Export menu makes it, in a form that
 * can be passed on as JSON: the SVG text, or the PNG / JPG / PDF bytes in base64.
 * width (png, jpg): the image width in px; by default EXPORT_IMAGE_WIDTH (raster.js).
 * @returns {Promise<{ format: string, encoding: "utf8" | "base64", data: string }>}
 */
export async function exportImageData(svg, format, { width = null } = {}) {
  if (format === "svg") return { format, encoding: "utf8", data: svg };
  if (format === "pdf") return { format, encoding: "base64", data: bytesToBase64(await svgToPdfBytes(svg)) };
  if (format !== "png" && format !== "jpg") throw new Error(`Unknown image format ${format}`);
  const dataUrl = await rasterizeSvg(svg, format, { width });
  return { format, encoding: "base64", data: dataUrl.slice(dataUrl.indexOf(",") + 1) };
}
