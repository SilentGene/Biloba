import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { documentDir, join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import { installNativeFileDrop } from "./nativeFileDrop.js";
import { gitHubStorage } from "./githubStorage.js";
import { isGitHubPath } from "./io/githubPaths.js";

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

// Local paths go to the file system, "github:…" paths to the user's GitHub repository.
async function readFilesAnywhere(paths, github) {
  return Promise.all(paths.map(async (path) => (
    isGitHubPath(path) ? github.readFile(path) : (await invoke("read_file_payloads", { paths: [path] }))[0]
  )));
}

async function writeTextAnywhere(path, content, github) {
  if (isGitHubPath(path)) return github.writeFile(path, content);
  await invoke("write_text_file", { path, content });
  return path;
}

function tauriDesktopApi() {
  const github = gitHubStorage();
  return {
    github,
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
      return normalizedPaths.length ? readFilesAnywhere(normalizedPaths, github) : [];
    },
    droppedFilePaths: () => [],
    readDropped: (paths) => invoke("read_file_payloads", { paths }),
    writeTextFile: (path, content) => writeTextAnywhere(path, content, github),
    saveProject: async (content, targetPath = null, fileName = "untitled.biloba.toml") => {
      const path = targetPath || await save({
        defaultPath: await defaultSavePath(fileName),
        filters: [
          { name: "Biloba project", extensions: ["toml", "biloba"] },
          { name: "All files", extensions: ["*"] }
        ]
      });
      if (!path) return null;
      return writeTextAnywhere(path, content, github);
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
    // Writes an export to a path without asking (AI connection: export_image). content is the
    // SVG text for svg and pdf, a data URL for png and jpg.
    writeExportFile: async (path, format, content) => {
      if (format === "svg") await invoke("write_text_file", { path, content });
      else if (format === "pdf") await invoke("write_binary_file", { path, bytes: await svgToPdfBytes(content) });
      else await invoke("write_binary_file", { path, bytes: dataUrlToBytes(content) });
      return path;
    },
    // The live MCP endpoint (src-tauri/src/mcp.rs).
    mcp: {
      start: (port, token) => invoke("mcp_start", { port, token }),
      stop: () => invoke("mcp_stop"),
      status: () => invoke("mcp_status"),
      respond: (id, body) => invoke("mcp_respond", { id, body }),
      onRequest: (handler) => listen("mcp-request", (event) => handler(event.payload))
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

// Browser version (e.g. the GitHub Pages site). Where the File System Access API exists
// (Chrome, Edge) files are opened and saved through handles, kept by file name for this
// page session, so Ctrl+S and Recent work on the same file. Elsewhere opening uses an
// <input type="file"> and saving downloads the file. The "path" of a browser file is its name.
const browserHandles = new Map();

function hasFileSystemAccess() {
  return typeof window !== "undefined"
    && typeof window.showOpenFilePicker === "function"
    && typeof window.showSaveFilePicker === "function";
}

function isAbortError(error) {
  return error?.name === "AbortError";
}

function pickerTypes(filters, mimeType = "text/plain") {
  return filters
    .map((filter) => ({
      description: filter.name,
      extensions: (filter.extensions || []).filter((extension) => extension && extension !== "*")
    }))
    .filter((filter) => filter.extensions.length)
    .map((filter) => ({
      description: filter.description,
      accept: { [mimeType]: filter.extensions.map((extension) => `.${extension}`) }
    }));
}

async function openBrowserFiles(format = "auto") {
  if (!hasFileSystemAccess()) return chooseBrowserFiles(format);
  let handles;
  try {
    handles = await window.showOpenFilePicker({ multiple: true, types: pickerTypes(filtersFor(format)) });
  } catch (error) {
    if (isAbortError(error)) return [];
    return chooseBrowserFiles(format);
  }
  return Promise.all(handles.map(async (handle) => {
    browserHandles.set(handle.name, handle);
    return browserFilePayload(await handle.getFile());
  }));
}

async function readBrowserFiles(paths) {
  return Promise.all(paths.map(async (path) => {
    const handle = browserHandles.get(path);
    if (!handle) throw new Error(`${path} is no longer open in this browser tab; open it again`);
    return browserFilePayload(await handle.getFile());
  }));
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function writeHandle(handle, data) {
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

// Saves `data` (string, Uint8Array or Blob, or an async function returning one, called only
// once the target is chosen) to `targetPath` when this tab holds a handle for it, otherwise
// to a file the user picks, or as a download where pickers are missing or refused (they need a
// recent click, which a slow export may outlast). Returns the saved name, or null if cancelled.
async function saveBrowserFile(data, { fileName, filters, mimeType = "text/plain", targetPath = null }) {
  const content = () => (typeof data === "function" ? data() : data);
  const knownHandle = targetPath ? browserHandles.get(targetPath) : null;
  if (knownHandle) {
    try {
      await writeHandle(knownHandle, await content());
      return targetPath;
    } catch (error) {
      if (error?.name !== "NotAllowedError") throw error;
    }
  }
  const suggestedName = (targetPath || fileName || "untitled").split(/[\\/]/).pop();
  if (hasFileSystemAccess()) {
    let handle = null;
    try {
      handle = await window.showSaveFilePicker({ suggestedName, types: pickerTypes(filters, mimeType) });
    } catch (error) {
      if (isAbortError(error)) return null;
      if (error?.name !== "SecurityError" && error?.name !== "NotAllowedError") throw error;
    }
    if (handle) {
      await writeHandle(handle, await content());
      browserHandles.set(handle.name, handle);
      return handle.name;
    }
  }
  const blob = await content();
  downloadBlob(blob instanceof Blob ? blob : new Blob([blob], { type: mimeType }), suggestedName);
  return suggestedName;
}

function browserFileApi() {
  const anyFile = { name: "All files", extensions: ["*"] };
  return {
    openFiles: openBrowserFiles,
    readFiles: readBrowserFiles,
    droppedFilePaths: () => [],
    writeTextFile: (path, content) => saveBrowserFile(content, { targetPath: path, filters: [anyFile] }),
    saveProject: (content, targetPath = null, fileName = "untitled.biloba.toml") => saveBrowserFile(content, {
      fileName,
      targetPath,
      filters: [{ name: "Biloba project", extensions: ["toml", "biloba"] }]
    }),
    exportNexusProject: (content, fileName = "untitled.biloba.nex") => saveBrowserFile(content, {
      fileName,
      filters: [{ name: "Biloba Nexus project", extensions: ["nex", "nexus"] }]
    }),
    exportNewick: (content, fileName = "biloba-export.nwk") => saveBrowserFile(content, {
      fileName,
      filters: [{ name: "Newick tree", extensions: ["nwk", "newick", "tree"] }]
    }),
    exportSvg: (content, fileName = "biloba-export.svg") => saveBrowserFile(content, {
      fileName,
      mimeType: "image/svg+xml",
      filters: [{ name: "SVG image", extensions: ["svg"] }]
    }),
    exportImage: (dataUrl, format, fileName = null) => {
      const extension = format === "jpg" ? "jpg" : "png";
      const mimeType = extension === "jpg" ? "image/jpeg" : "image/png";
      return saveBrowserFile(new Blob([dataUrlToBytes(dataUrl)], { type: mimeType }), {
        fileName: fileName || `biloba-export.${extension}`,
        mimeType,
        filters: [{ name: `${extension.toUpperCase()} image`, extensions: [extension] }]
      });
    },
    exportPdf: (svgContent, fileName = "biloba-export.pdf") => saveBrowserFile(
      async () => new Blob([await svgToPdfBytes(svgContent)], { type: "application/pdf" }),
      { fileName, mimeType: "application/pdf", filters: [{ name: "PDF document", extensions: ["pdf"] }] }
    )
  };
}

export function installDesktopApi() {
  if (typeof window === "undefined" || window.biloba) return;
  window.biloba = isTauriRuntime() ? tauriDesktopApi() : browserFileApi();
  if (isTauriRuntime()) installNativeFileDrop();
}
