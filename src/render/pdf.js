import { t } from "../i18nCore.js";
// PDF export: the drawing's SVG to PDF bytes (jsPDF + svg2pdf.js, loaded when first needed).

function svgExportSize(svgElement) {
  const viewBox = String(svgElement.getAttribute("viewBox") || "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const viewBoxWidth = viewBox.length === 4 && Number.isFinite(viewBox[2]) ? viewBox[2] : 0;
  const viewBoxHeight = viewBox.length === 4 && Number.isFinite(viewBox[3]) ? viewBox[3] : 0;
  const attributeWidth = Number.parseFloat(svgElement.getAttribute("width"));
  const attributeHeight = Number.parseFloat(svgElement.getAttribute("height"));
  return {
    width: Math.max(1, Number.isFinite(attributeWidth) ? attributeWidth : viewBoxWidth || 1),
    height: Math.max(1, Number.isFinite(attributeHeight) ? attributeHeight : viewBoxHeight || 1)
  };
}

function sanitizeSvgForPdf(svgElement) {
  const attributesWhereNoneIsInvalid = [
    "stroke-width",
    "stroke-linecap",
    "font-family",
    "font-weight",
    "font-size",
    "text-anchor"
  ];
  svgElement.querySelectorAll("*").forEach((element) => {
    attributesWhereNoneIsInvalid.forEach((attribute) => {
      if (String(element.getAttribute(attribute) || "").trim().toLowerCase() === "none") {
        element.removeAttribute(attribute);
      }
    });
  });
}

export async function svgToPdfBytes(svgContent) {
  const { jsPDF } = await import("jspdf");
  await import("svg2pdf.js");
  const parsed = new DOMParser().parseFromString(String(svgContent || ""), "image/svg+xml");
  if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg") {
    throw new Error(t("Could not parse the SVG for PDF export"));
  }
  const svgElement = parsed.documentElement;
  sanitizeSvgForPdf(svgElement);
  const { width, height } = svgExportSize(svgElement);
  const pointsPerPixel = 72 / 96;
  const pageWidth = width * pointsPerPixel;
  const pageHeight = height * pointsPerPixel;
  const pdf = new jsPDF({
    orientation: pageWidth >= pageHeight ? "landscape" : "portrait",
    unit: "pt",
    format: [pageWidth, pageHeight],
    compress: true,
    putOnlyUsedFonts: true
  });
  await pdf.svg(svgElement, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  return new Uint8Array(pdf.output("arraybuffer"));
}

export function bytesToBase64(bytes) {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
