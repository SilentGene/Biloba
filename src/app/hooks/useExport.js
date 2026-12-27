import { rasterizeSvg } from "../../render/raster.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import { t } from "../../i18nCore.js";
import { errorText } from "../../utils/errorText.js";

// Exporting the drawing as SVG, PNG, JPG or PDF.
export function useExport({ activeTree, setOpenMenu, setStatus, showCanvasError, svgRef }) {
  async function exportSvg() {
    if (!activeTree) return;
    const svg = svgRef.current?.exportSvg?.();
    const saved = await window.biloba?.exportSvg(svg, defaultExportFileName(activeTree, "svg"));
    if (saved) setStatus(t("Exported SVG {saved}", { saved }));
  }

  async function exportRaster(format) {
    if (!activeTree) return;
    const svg = svgRef.current?.exportSvg?.();
    const dataUrl = svg ? await rasterizeSvg(svg, format) : null;
    const saved = dataUrl ? await window.biloba?.exportImage(dataUrl, format, defaultExportFileName(activeTree, format)) : null;
    if (saved) setStatus(t("Exported {format} {saved}", { format: format.toUpperCase(), saved }));
  }

  async function exportPdf() {
    const svg = svgRef.current?.exportSvg?.();
    if (!svg) {
      setStatus(t("Could not prepare the tree for PDF export"));
      return;
    }
    const saved = await window.biloba?.exportPdf(svg, defaultExportFileName(activeTree, "pdf"));
    if (saved) setStatus(t("Exported PDF {saved}", { saved }));
  }

  async function exportAs(format) {
    setOpenMenu(null);
    try {
      if (format === "svg") await exportSvg();
      if (format === "png" || format === "jpg") await exportRaster(format);
      if (format === "pdf") await exportPdf();
    } catch (error) {
      showCanvasError(t("Could not export {format}: {message}", { format: format.toUpperCase(), message: errorText(error) }));
    }
  }

  return { exportAs };
}
