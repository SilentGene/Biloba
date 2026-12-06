// screenshot and export_image (tools.js imageTools) for a host that can draw the tree: the app
// draws its own canvas (useAutomationBridge); the standalone server has the app page draw it in a
// headless browser (mcp/renderer.js).

import { imageFormatOfPath, imageFormats } from "../render/imageExport.js";
import { fail, requireActiveTab } from "./targets.js";

function imageWidth(value, fallback) {
  if (value === undefined || value === null) return fallback;
  const width = Math.round(Number(value));
  if (!Number.isFinite(width)) fail("width must be a number.");
  return Math.max(200, Math.min(4000, width));
}

/**
 * @param {{
 *   renderImage: (present: any, options: { format: string, width: number | null }) => Promise<{ format: string, encoding: "utf8" | "base64", data: string }>,
 *   writeImage: (path: string, image: { format: string, encoding: string, data: string }) => Promise<string>,
 *   checkTarget?: (path: string, format: string) => void
 * }} host renderImage draws the active tree of the state as render/imageExport.js exportImageData
 *   does; writeImage writes such an image and resolves to the path written; checkTarget (optional)
 *   throws if the path cannot be written, before anything is drawn.
 */
export function imageCommands({ renderImage, writeImage, checkTarget = () => {} }) {
  return {
    screenshot: {
      kind: "read",
      async run(present, args) {
        requireActiveTab(present);
        const width = imageWidth(args.width, 1200);
        const image = await renderImage(present, { format: "png", width });
        return { result: { image: { data: image.data, mimeType: "image/png" }, width } };
      }
    },
    export_image: {
      kind: "file",
      async run(present, args) {
        requireActiveTab(present);
        const path = String(args.path || "") || fail("path is required.");
        const format = args.format || imageFormatOfPath(path)
          || fail("Give format (svg, png, jpg or pdf), or a path ending in .svg, .png, .jpg or .pdf.");
        if (!imageFormats.includes(format)) fail("format must be svg, png, jpg or pdf.");
        checkTarget(path, format);
        const width = format === "png" || format === "jpg" ? imageWidth(args.width, null) : null;
        const image = await renderImage(present, { format, width });
        const exported = await writeImage(path, image);
        return { result: { exported, format, ...(width ? { width } : {}) } };
      }
    }
  };
}
