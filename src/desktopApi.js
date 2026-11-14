import { invoke } from "@tauri-apps/api/core";
import { documentDir, join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import { installNativeFileDrop } from "./nativeFileDrop.js";

const importFilters = {
  newick: [{ name: "Newick trees", extensions: ["nwk", "newick", "tree", "treefile", "txt"] }],
  nexus: [{ name: "Nexus trees", extensions: ["nex", "nexus", "trees", "txt"] }],
  phyloxml: [{ name: "phyloXML trees", extensions: ["phyloxml", "xml"] }],
  nexml: [{ name: "NeXML trees", extensions: ["nexml", "xml"] }],
  phyjson: [{ name: "phyJSON trees", extensions: ["json"] }],
  project: [{ name: "Biloba project", extensions: ["toml", "biloba"] }],
  dataset: [{ name: "Biloba dataset", extensions: ["toml"] }]
};

const allImportFilters = [
  {
    name: "Biloba supported files",
    extensions: ["nwk", "newick", "tree", "treefile", "nex", "nexus", "phyloxml", "nexml", "xml", "json", "toml", "biloba", "txt"]
  }
];

function isTauriRuntime() {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

function filtersFor(format) {
  const filters = importFilters[format] || allImportFilters;
  return format === "dataset"
    ? filters
    : [...filters, { name: "All files", extensions: ["*"] }];
}

function normalizePaths(selection) {
  if (!selection) return [];
  return Array.isArray(selection) ? selection : [selection];
}

function dataUrlToBytes(dataUrl) {
  const payload = dataUrl.replace(/^data:image\/\w+;base64,/, "");
  const binary = atob(payload);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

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

async function svgToPdfBytes(svgContent) {
  const { jsPDF } = await import("jspdf");
  await import("svg2pdf.js");
  const parsed = new DOMParser().parseFromString(String(svgContent || ""), "image/svg+xml");
  if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg") {
    throw new Error("Could not parse the SVG for PDF export");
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

async function defaultSavePath(fileName) {
  try {
    return await join(await documentDir(), fileName);
  } catch {
    return fileName;
  }
}

function browserAcceptValue(format) {
  return (importFilters[format] || allImportFilters)
    .flatMap((filter) => filter.extensions || [])
    .filter((extension) => extension && extension !== "*")
    .map((extension) => `.${extension}`)
    .join(",");
}

function browserFilePayload(file) {
  return file.text().then((content) => ({
    path: file.webkitRelativePath || file.name,
    name: file.name,
    ext: file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "",
    content
  }));
}

function chooseBrowserFiles(format = "auto") {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    let settled = false;
    const finish = (files = []) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("focus", handleFocus);
      input.remove();
      resolve(Promise.all([...files].map(browserFilePayload)));
    };
    const handleFocus = () => {
      window.setTimeout(() => {
        if (!input.files?.length) finish();
      }, 0);
    };
    input.type = "file";
    input.multiple = true;
    input.accept = browserAcceptValue(format);
    input.hidden = true;
    input.addEventListener("change", () => finish(input.files || []), { once: true });
    input.addEventListener("cancel", () => finish(), { once: true });
    window.addEventListener("focus", handleFocus, { once: true });
    document.body.append(input);
    input.click();
  });
}

function tauriDesktopApi() {
  return {
    openFiles: async (format = "auto") => {
      const selection = await open({
        multiple: true,
        directory: false,
        filters: filtersFor(format)
      });
      const paths = normalizePaths(selection);
      return paths.length ? invoke("read_file_payloads", { paths }) : [];
    },
    readFiles: async (paths) => {
      const normalizedPaths = normalizePaths(paths);
      return normalizedPaths.length ? invoke("read_file_payloads", { paths: normalizedPaths }) : [];
    },
    droppedFilePaths: () => [],
    readDropped: (paths) => invoke("read_file_payloads", { paths }),
    writeTextFile: async (path, content) => {
      await invoke("write_text_file", { path, content });
      return path;
    },
    saveProject: async (content, targetPath = null, fileName = "untitled.biloba.toml") => {
      const path = targetPath || await save({
        defaultPath: await defaultSavePath(fileName),
        filters: [
          { name: "Biloba project", extensions: ["toml", "biloba"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invoke("write_text_file", { path, content });
      return path;
    },
    exportNexusProject: async (content, fileName = "untitled.biloba.nex") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: "Biloba Nexus project", extensions: ["nex", "nexus"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invoke("write_text_file", { path, content });
      return path;
    },
    exportNewick: async (content, fileName = "biloba-export.nwk") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: "Newick tree", extensions: ["nwk", "newick", "tree"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invoke("write_text_file", { path, content });
      return path;
    },
    exportSvg: async (content, fileName = "biloba-export.svg") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: "SVG image", extensions: ["svg"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invoke("write_text_file", { path, content });
      return path;
    },
    exportImage: async (dataUrl, format, fileName = null) => {
      const extension = format === "jpg" ? "jpg" : "png";
      const path = await save({
        defaultPath: fileName || `biloba-export.${extension}`,
        filters: [
          { name: `${extension.toUpperCase()} image`, extensions: [extension] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invoke("write_binary_file", { path, bytes: dataUrlToBytes(dataUrl) });
      return path;
    },
    exportPdf: async (svgContent, fileName = "biloba-export.pdf") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: "PDF document", extensions: ["pdf"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      const bytes = await svgToPdfBytes(svgContent);
      await invoke("write_binary_file", { path, bytes });
      return path;
    }
  };
}

function browserFileApi() {
  return {
    openFiles: chooseBrowserFiles,
    droppedFilePaths: () => [],
    writeTextFile: async () => null,
    saveProject: async () => null,
    exportNexusProject: async () => null,
    exportNewick: async () => null,
    exportSvg: async () => null,
    exportImage: async () => null,
    exportPdf: async () => null
  };
}

export function installDesktopApi() {
  if (typeof window === "undefined" || window.biloba) return;
  window.biloba = isTauriRuntime() ? tauriDesktopApi() : browserFileApi();
  if (isTauriRuntime()) installNativeFileDrop();
}
