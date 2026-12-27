import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { documentDir, join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import { installNativeFileDrop } from "./nativeFileDrop.js";
import { gitHubStorage } from "./githubStorage.js";
import { isGitHubPath } from "./io/githubPaths.js";
import { rememberBrowserFile } from "./io/browserFiles.js";
import { svgToPdfBytes } from "./render/pdf.js";
import { base64ToBytes, bytesToBase64 } from "./render/pdfBytes.js";
import { msg, t } from "./i18nCore.js";

// Biloba's own web pages; the desktop side (open_project_page in src-tauri/src/lib.rs)
// keeps the same list, so the page can only name one of these.
export const projectPages = {
  repository: "https://github.com/SilentGene/Biloba",
  documentation: "https://silentgene.github.io/Biloba/docs/",
  "documentation-zh": "https://silentgene.github.io/Biloba/docs/zh_CN/"
};

// The documentation page for an interface language (only English and Simplified Chinese exist).
export function documentationPage(language) {
  return language === "zh-CN" ? "documentation-zh" : "documentation";
}

const importFilters = {
  newick: [{ name: msg("Newick trees"), extensions: ["nwk", "newick", "tree", "treefile", "txt"] }],
  nexus: [{ name: msg("Nexus trees"), extensions: ["nex", "nexus", "trees", "txt"] }],
  phyloxml: [{ name: msg("phyloXML trees"), extensions: ["phyloxml", "xml"] }],
  nexml: [{ name: msg("NeXML trees"), extensions: ["nexml", "xml"] }],
  phyjson: [{ name: msg("phyJSON trees"), extensions: ["json"] }],
  project: [{ name: msg("Biloba project"), extensions: ["toml"] }],
  dataset: [{ name: msg("Biloba dataset"), extensions: ["toml"] }]
};

const allImportFilters = [
  {
    name: msg("Biloba supported files"),
    extensions: ["nwk", "newick", "tree", "treefile", "nex", "nexus", "phyloxml", "nexml", "xml", "json", "toml", "txt"]
  }
];

function isTauriRuntime() {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

function filtersFor(format) {
  const filters = (importFilters[format] || allImportFilters).map((filter) => ({ ...filter, name: t(filter.name) }));
  return format === "dataset"
    ? filters
    : [...filters, { name: t("All files"), extensions: ["*"] }];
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

// A local file; read_file_payloads answers with an `error` in place of the text it could not read.
async function readLocalFile(path) {
  const [file] = await invoke("read_file_payloads", { paths: [path] });
  if (file.error) throw new Error(file.error);
  return file;
}

// Calls a command with bytes as they are: as a JSON argument they would become a list of numbers,
// several times the size. The other arguments go in a header, which holds only ASCII (src-tauri/src/lib.rs).
function invokeWithBytes(command, args, bytes) {
  const header = bytesToBase64(new TextEncoder().encode(JSON.stringify(args)));
  return invoke(command, bytes, { headers: { "Biloba-Args": header } });
}

// Local paths go to the file system, "github:…" paths to the user's GitHub repository.
async function readFilesAnywhere(paths, github) {
  return Promise.all(paths.map((path) => (
    isGitHubPath(path) ? github.readFile(path) : readLocalFile(path)
  )));
}

async function writeTextAnywhere(path, content, github) {
  if (isGitHubPath(path)) return github.writeFile(path, content);
  await invoke("write_text_file", { path, content });
  return path;
}

// The tree library's library.json in the app's config folder (src-tauri/src/library.rs); the
// page never names its path. Only the desktop app has it: the web version has no collections.
function libraryStorage() {
  return {
    // Resolves to { path, content, setAside }: content is null when there is no library yet,
    // setAside the path an unreadable library.json was moved to.
    read: () => invoke("library_read"),
    write: (content) => invoke("library_write", { content }),
    reveal: () => invoke("library_reveal"),
    // Shows a local file selected in the file manager (its folder, if the file is gone).
    revealFile: (path) => invoke("reveal_file", { path }),
    // The start of each local file (null where it cannot be read), for searching project notes.
    fileHeads: (paths) => invoke("file_heads", { paths }),
    // The dataset types of each local project: [{ path, modified }] in, [{ modified, types }] out
    // (types null when unchanged since modified; null where the file cannot be read).
    datasetTypes: (files) => invoke("dataset_types", { files }),
    // Library archives (io/libraryArchive.js). saveArchive asks where to save the zip and
    // resolves to its path, or null when cancelled.
    saveArchive: async (bytes, fileName) => {
      const path = await save({
        defaultPath: await defaultSavePath(fileName),
        filters: [{ name: t("Biloba library"), extensions: ["zip"] }]
      });
      if (!path) return null;
      await invokeWithBytes("write_binary_file", { path }, bytes);
      return path;
    },
    // Writes an automatic backup zip `name` (Biloba_library_backup_<date>.zip) into `folder` and
    // removes the oldest automatic backups there beyond `keep` (0: none); resolves to its path.
    backup: (folder, name, bytes, keep) => invokeWithBytes("library_backup", { folder, name, keep }, bytes),
    // Picks a library zip and resolves to { path, bytes }, or null when cancelled.
    pickArchive: async () => {
      const [path] = normalizePaths(await open({
        multiple: false,
        directory: false,
        filters: [{ name: t("Biloba library"), extensions: ["zip"] }]
      }));
      if (!path) return null;
      return { path, bytes: new Uint8Array(await invoke("read_library_archive", { path })) };
    },
    // Picks the folder an imported library's trees go into; null when cancelled.
    pickFolder: async (title) => normalizePaths(await open({ multiple: false, directory: true, title }))[0] || null,
    // Writes the files [{ name, content }] into a new folder named `folder` (numbered when taken)
    // in `parent`; resolves to { folder, paths }.
    unpack: (parent, folder, files) => invoke("library_unpack", { parent, folder, files }),
    // Whether each file still exists. GitHub files are not checked (that needs the network)
    // and count as existing; opening one that is gone reports the error.
    pathsExist: async (paths) => {
      const localPaths = paths.filter((path) => !isGitHubPath(path));
      const found = localPaths.length ? await invoke("paths_exist", { paths: localPaths }) : [];
      const exists = new Map(localPaths.map((path, index) => [path, found[index]]));
      return paths.map((path) => (isGitHubPath(path) ? true : Boolean(exists.get(path))));
    }
  };
}

// In-app updates (desktop only; the web version is always current). The updater plugin reads
// latest.json from the newest GitHub release and checks the update's signature against the
// public key in tauri.conf.json. The found update is kept here until it is installed.
function appUpdater() {
  let pending = null;
  return {
    // Resolves to { version, notes, date } when a newer version exists, else null.
    async check() {
      const { check } = await import("@tauri-apps/plugin-updater");
      if (pending) await pending.close().catch(() => {});
      pending = await check();
      return pending ? { version: pending.version, notes: pending.body || "", date: pending.date || "" } : null;
    },
    // Downloads and installs the found update, reporting (downloaded, total) bytes, then restarts.
    async install(onProgress) {
      if (!pending) throw new Error(t("No update to install"));
      const { relaunch } = await import("@tauri-apps/plugin-process");
      let downloaded = 0;
      let total = 0;
      await pending.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength || 0;
        else if (event.event === "Progress") downloaded += event.data.chunkLength;
        onProgress?.(downloaded, total);
      });
      await relaunch();
    }
  };
}

function tauriDesktopApi() {
  const github = gitHubStorage();
  return {
    openProjectPage: (page) => invoke("open_project_page", { page }),
    github,
    library: libraryStorage(),
    updates: appUpdater(),
    openFiles: async (format = "auto") => {
      const selection = await open({
        multiple: true,
        directory: false,
        filters: filtersFor(format)
      });
      const paths = normalizePaths(selection);
      return paths.length ? invoke("read_file_payloads", { paths }) : [];
    },
    // Paths of tree or project files the user picks, without reading them (adding files to a
    // collection, locating a moved file). An empty list when cancelled.
    pickFilePaths: async ({ multiple = true } = {}) => normalizePaths(await open({
      multiple,
      directory: false,
      filters: filtersFor("auto")
    })),
    readFiles: async (paths) => {
      const normalizedPaths = normalizePaths(paths);
      return normalizedPaths.length ? readFilesAnywhere(normalizedPaths, github) : [];
    },
    // The text of an open file as it is on disk now.
    readCurrentText: async (path) => (isGitHubPath(path)
      ? github.readCurrentText(path)
      : (await readLocalFile(path)).content),
    // The desktop window stays hidden until the interface is drawn (src-tauri/src/lib.rs).
    showWindow: () => invoke("show_main_window"),
    // Files opened from the system: double-clicked, "Open with", command line
    // (src-tauri/src/open_files.rs). onOpenFiles tells that paths wait, takeOpenFiles fetches them.
    onOpenFiles: (handler) => listen("open-files", () => handler()),
    takeOpenFiles: () => invoke("take_open_files"),
    droppedFilePaths: () => [],
    readDropped: (paths) => invoke("read_file_payloads", { paths }),
    writeTextFile: (path, content) => writeTextAnywhere(path, content, github),
    saveProject: async (content, targetPath = null, fileName = "untitled.biloba.toml") => {
      const path = targetPath || await save({
        defaultPath: await defaultSavePath(fileName),
        filters: [
          { name: t("Biloba project"), extensions: ["toml"] },
          { name: t("All files"), extensions: ["*"] }
        ]
      });
      if (!path) return null;
      return writeTextAnywhere(path, content, github);
    },
    exportNexusProject: async (content, fileName = "untitled.biloba.nex") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: t("Biloba Nexus project"), extensions: ["nex", "nexus"] },
          { name: t("All files"), extensions: ["*"] }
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
          { name: t("Newick tree"), extensions: ["nwk", "newick", "tree"] },
          { name: t("All files"), extensions: ["*"] }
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
          { name: t("SVG image"), extensions: ["svg"] },
          { name: t("All files"), extensions: ["*"] }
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
          { name: t("{format} image", { format: extension.toUpperCase() }), extensions: [extension] },
          { name: t("All files"), extensions: ["*"] }
        ]
      });
      if (!path) return null;
      await invokeWithBytes("write_binary_file", { path }, dataUrlToBytes(dataUrl));
      return path;
    },
    // Writes an image made by exportImageData (render/imageExport.js) to a path without asking
    // (AI connection: export_image).
    writeImageFile: async (path, image) => {
      if (image.encoding === "utf8") await invoke("write_text_file", { path, content: image.data });
      else await invokeWithBytes("write_binary_file", { path }, base64ToBytes(image.data));
      return path;
    },
    // The live MCP endpoint (src-tauri/src/mcp.rs).
    mcp: {
      start: (port, token) => invoke("mcp_start", { port, token }),
      stop: () => invoke("mcp_stop"),
      status: () => invoke("mcp_status"),
      freePort: (port) => invoke("mcp_free_port", { port }),
      respond: (id, body) => invoke("mcp_respond", { id, body }),
      onRequest: (handler) => listen("mcp-request", (event) => handler(event.payload))
    },
    // Outlines of installed fonts, for PDF text without a font (render/pdfGlyphs.js).
    glyphOutlines: (characters, bold) => invoke("glyph_outlines", { characters, bold }),
    exportPdf: async (svgContent, fileName = "biloba-export.pdf") => {
      const path = await save({
        defaultPath: fileName,
        filters: [
          { name: t("PDF document"), extensions: ["pdf"] },
          { name: t("All files"), extensions: ["*"] }
        ]
      });
      if (!path) return null;
      const bytes = await svgToPdfBytes(svgContent);
      await invokeWithBytes("write_binary_file", { path }, bytes);
      return path;
    }
  };
}

// Browser version (e.g. the GitHub Pages site). Where the File System Access API exists
// (Chrome, Edge) files are opened and saved through handles, kept by "path" (io/browserFiles.js)
// for this page session, so Ctrl+S and Recent work on the same file. Elsewhere opening uses an
// <input type="file"> and saving downloads the file.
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
    const path = await rememberBrowserFile(browserHandles, handle.name, handle);
    return { ...(await browserFilePayload(await handle.getFile())), path };
  }));
}

async function readBrowserFiles(paths) {
  return Promise.all(paths.map(async (path) => {
    const handle = browserHandles.get(path);
    if (!handle) throw new Error(t("{path} is no longer open in this browser tab; open it again", { path }));
    return { ...(await browserFilePayload(await handle.getFile())), path };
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
// recent click, which a slow export may outlast). Returns the saved file's path, or null if cancelled.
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
  const suggestedName = (knownHandle?.name || targetPath || fileName || "untitled").split(/[\\/]/).pop();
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
      // A tab without a handle (a dropped file) gives up its path for the file it is now saved to.
      if (!knownHandle) browserHandles.delete(targetPath);
      return rememberBrowserFile(browserHandles, handle.name, handle);
    }
  }
  const blob = await content();
  downloadBlob(blob instanceof Blob ? blob : new Blob([blob], { type: mimeType }), suggestedName);
  // A download has no handle; its path must not be that of another open file.
  return targetPath || (hasFileSystemAccess() ? rememberBrowserFile(browserHandles, suggestedName) : suggestedName);
}

function browserFileApi() {
  const anyFile = { name: t("All files"), extensions: ["*"] };
  return {
    openProjectPage: async (page) => {
      if (projectPages[page]) window.open(projectPages[page], "_blank", "noopener,noreferrer");
    },
    openFiles: openBrowserFiles,
    readFiles: readBrowserFiles,
    readCurrentText: async (path) => (await readBrowserFiles([path]))[0].content,
    droppedFilePaths: () => [],
    // A path for a dropped file, which comes without a handle.
    droppedFilePath: (name) => (hasFileSystemAccess() ? rememberBrowserFile(browserHandles, name) : name),
    writeTextFile: (path, content) => saveBrowserFile(content, { targetPath: path, filters: [anyFile] }),
    saveProject: (content, targetPath = null, fileName = "untitled.biloba.toml") => saveBrowserFile(content, {
      fileName,
      targetPath,
      filters: [{ name: t("Biloba project"), extensions: ["toml"] }]
    }),
    exportNexusProject: (content, fileName = "untitled.biloba.nex") => saveBrowserFile(content, {
      fileName,
      filters: [{ name: t("Biloba Nexus project"), extensions: ["nex", "nexus"] }]
    }),
    exportNewick: (content, fileName = "biloba-export.nwk") => saveBrowserFile(content, {
      fileName,
      filters: [{ name: t("Newick tree"), extensions: ["nwk", "newick", "tree"] }]
    }),
    exportSvg: (content, fileName = "biloba-export.svg") => saveBrowserFile(content, {
      fileName,
      mimeType: "image/svg+xml",
      filters: [{ name: t("SVG image"), extensions: ["svg"] }]
    }),
    exportImage: (dataUrl, format, fileName = null) => {
      const extension = format === "jpg" ? "jpg" : "png";
      const mimeType = extension === "jpg" ? "image/jpeg" : "image/png";
      return saveBrowserFile(new Blob([dataUrlToBytes(dataUrl)], { type: mimeType }), {
        fileName: fileName || `biloba-export.${extension}`,
        mimeType,
        filters: [{ name: t("{format} image", { format: extension.toUpperCase() }), extensions: [extension] }]
      });
    },
    exportPdf: (svgContent, fileName = "biloba-export.pdf") => saveBrowserFile(
      async () => new Blob([await svgToPdfBytes(svgContent)], { type: "application/pdf" }),
      { fileName, mimeType: "application/pdf", filters: [{ name: t("PDF document"), extensions: ["pdf"] }] }
    )
  };
}

export function installDesktopApi() {
  if (typeof window === "undefined" || window.biloba) return;
  window.biloba = isTauriRuntime() ? tauriDesktopApi() : browserFileApi();
  if (isTauriRuntime()) installNativeFileDrop();
}
