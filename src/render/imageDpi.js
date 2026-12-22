import { base64ToBytes, bytesToBase64 } from "./pdfBytes.js";

// The resolution written into exported PNG and JPG files: the size they are printed or placed at.
export const EXPORT_DPI = 300;

function crc32(bytes) {
  let crc = 0xffffffff;
  bytes.forEach((byte) => {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  });
  return (crc ^ 0xffffffff) >>> 0;
}

// The PNG chunk that holds the resolution, in pixels per metre.
function pngResolutionChunk(dpi) {
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  const perMetre = Math.round(dpi / 0.0254);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  view.setUint32(8, perMetre);
  view.setUint32(12, perMetre);
  chunk[16] = 1;
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  return chunk;
}

/**
 * The PNG or JPG data URL of a canvas with its resolution set; the pixels stay as they are.
 * Canvases write none. Only the start of the base64 text is decoded, as images can be large: the
 * parts changed here end at multiples of 3 bytes, so at whole groups of 4 characters.
 */
export function withDpi(dataUrl, dpi = EXPORT_DPI) {
  const start = dataUrl.indexOf(",") + 1;
  const prefix = dataUrl.slice(0, start);
  if (prefix.startsWith("data:image/png")) {
    // After the signature (8 bytes) and the IHDR chunk (25 bytes), which must come first.
    const headerEnd = start + 44;
    return dataUrl.slice(0, headerEnd) + bytesToBase64(pngResolutionChunk(dpi)) + dataUrl.slice(headerEnd);
  }
  if (prefix.startsWith("data:image/jpeg")) {
    const headerEnd = start + 24;
    const header = base64ToBytes(dataUrl.slice(start, headerEnd));
    if (String.fromCharCode(...header.subarray(6, 10)) !== "JFIF") return dataUrl;
    header[13] = 1; // dots per inch
    const view = new DataView(header.buffer);
    view.setUint16(14, dpi);
    view.setUint16(16, dpi);
    return prefix + bytesToBase64(header) + dataUrl.slice(headerEnd);
  }
  return dataUrl;
}
