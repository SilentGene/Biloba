import { rasterizeSvg } from "../../render/raster.js";
import { defaultExportFileName } from "../../io/exportFileName.js";

// Exporting the drawing as SVG, PNG, JPG or PDF.
export function useExport({ activeTree, setOpenMenu, setStatus, svgRef }) {
  async function exportSvg() {
    if (!activeTree) return;
    const svg = svgRef.current?.exportSvg?.();
    const saved = await window.biloba?.exportSvg(svg, defaultExportFileName(activeTree, "svg"));
    if (saved) setStatus(`Exported SVG ${saved}`);
  }

  async function exportRaster(format) {
    if (!activeTree) return;
    const svg = svgRef.current?.exportSvg?.();
    const dataUrl = svg ? await rasterizeSvg(svg, format) : null;
    const saved = dataUrl ? await window.biloba?.exportImage(dataUrl, format, defaultExportFileName(activeTree, format)) : null;
    if (saved) setStatus(`Exported ${format.toUpperCase()} ${saved}`);
  }

  async function exportAs(format) {
    setOpenMenu(null);
    if (format === "svg") {
      await exportSvg();
      return;
    }
    if (format === "png" || format === "jpg") {
      await exportRaster(format);
      return;
    }
    if (format === "pdf") {
      const svg = svgRef.current?.exportSvg?.();
      if (!svg) {
        setStatus("Could not prepare the tree for PDF export");
        return;
      }
      try {
        const saved = await window.biloba?.exportPdf(svg, defaultExportFileName(activeTree, "pdf"));
        if (saved) setStatus(`Exported PDF ${saved}`);
      } catch (error) {
        setStatus(`Could not export PDF: ${error.message}`);
      }
    }
  }

  return { exportAs };
}
