// The font files a PDF may need for text outside its built-in fonts: Roboto (Greek, Cyrillic,
// accented Latin, mathematical signs), cut into small files by character range. Chinese is left
// out on purpose: its fonts would add over 3 MB to the app (see pdfGlyphs.js). Each file is a module of its own,
// loaded when a PDF needs it; they are inlined as data URLs because the desktop app's content
// security policy does not let the page fetch files.
import unicodeRanges from "@fontsource/roboto/unicode.json";
import { base64ToBytes } from "./pdfBytes.js";

const files = import.meta.glob(
  "/node_modules/@fontsource/roboto/files/roboto-{greek,greek-ext,math,latin-ext,cyrillic,cyrillic-ext,vietnamese}-400-normal.woff",
  { query: "?inline", import: "default" }
);

/** @type {{ name: string, unicodeRange: string, load: () => Promise<Uint8Array> }[]} */
export const pdfFontFiles = Object.entries(unicodeRanges).flatMap(([subset, unicodeRange]) => {
  const load = files[`/node_modules/@fontsource/roboto/files/roboto-${subset}-400-normal.woff`];
  if (!load) return [];
  return [{ name: `roboto-${subset}`, unicodeRange, load: async () => base64ToBytes((await load()).split(",")[1]) }];
});
