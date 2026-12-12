import { useEffect } from "react";
import { t } from "../../i18nCore.js";

let openParamHandled = false;

// `?open=<path>` in the web version opens a file served from the same site, e.g.
// ?open=examples/showcase/showcase.toml (the README's "Try it online" link).
// Other origins are refused; the parameter is removed after it is read.
function sameSiteOpenUrl() {
  if (typeof window === "undefined" || openParamHandled) return null;
  const params = new URLSearchParams(window.location.search);
  const value = params.get("open");
  if (!value) return null;
  openParamHandled = true;
  params.delete("open");
  const query = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  const url = new URL(value, window.location.href);
  return url.origin === window.location.origin ? url : null;
}

// Opening files from dialogs, recent files, drag and drop, and the `?open=` link.
export function useOpenFiles({ importPayloads, openLibrary, openGitHubDialog, setOpenMenu, setStatus, showCanvasError }) {

  useEffect(() => {
    const url = sameSiteOpenUrl();
    if (!url) return;
    const name = decodeURIComponent(url.pathname.split("/").pop() || "file");
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(t("{name}: HTTP {status}", { name, status: response.status }));
        return response.text();
      })
      // No path: the file is not added to Recent and Ctrl+S asks where to save.
      .then((content) => importPayloads([{
        path: "",
        name,
        ext: name.includes(".") ? name.slice(name.lastIndexOf(".")).toLowerCase() : "",
        content
      }]))
      .catch((error) => showCanvasError(t("Could not open file: {message}", { message: error.message })));
    // Runs once on start; importPayloads changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openFiles() {
    if (openLibrary) {
      setOpenMenu(null);
      return openLibrary();
    }
    if (!window.biloba) return;
    try {
      const files = await window.biloba.openFiles();
      await importPayloads(files);
    } catch (error) {
      showCanvasError(t("Could not import file: {message}", { message: error.message }));
    }
  }

  async function openFilesAs(format) {
    setOpenMenu(null);
    if (openLibrary && format === "project") return openLibrary();
    if (format === "github") {
      openGitHubDialog("open");
      return;
    }
    if (!window.biloba) return;
    try {
      const files = await window.biloba.openFiles(format);
      await importPayloads(files, format);
    } catch (error) {
      showCanvasError(t("Could not import file: {message}", { message: error.message }));
    }
  }

  async function openDatasetFiles() {
    if (!window.biloba) return;
    try {
      const files = await window.biloba.openFiles("dataset");
      const invalidFile = files.find((file) => !file.name?.toLowerCase().endsWith(".toml"));
      if (invalidFile) throw new Error(t("Dataset files must use the .toml extension"));
      await importPayloads(files, "dataset");
    } catch (error) {
      showCanvasError(t("Could not import dataset: {message}", { message: error.message }));
    }
  }

  async function openRecentFile(path) {
    setOpenMenu(null);
    if (!window.biloba?.readFiles) return;
    try {
      const files = await window.biloba.readFiles([path]);
      await importPayloads(files);
    } catch (error) {
      showCanvasError(t("Could not open recent file: {message}", { message: error.message }));
    }
  }

  function hasDraggedFiles(event) {
    return [...(event.dataTransfer?.types || [])].includes("Files");
  }

  async function readBrowserDroppedFiles(files) {
    return Promise.all(files.map(async (file) => ({
      path: file.path || file.name,
      name: file.name,
      ext: file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "",
      content: await file.text()
    })));
  }

  async function readDroppedFiles(files) {
    const directPaths = files.map((file) => file.path).filter(Boolean);
    let desktopPaths = directPaths;
    if (!desktopPaths.length && window.biloba?.droppedFilePaths) {
      try {
        desktopPaths = window.biloba.droppedFilePaths(files);
      } catch {
        desktopPaths = [];
      }
    }
    if (desktopPaths.length) return window.biloba?.readDropped(desktopPaths) || [];
    return readBrowserDroppedFiles(files);
  }

  function onDragOver(event) {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  async function onDrop(event) {
    event.preventDefault();
    const files = [...(event.dataTransfer?.files || [])];
    if (!files.length) {
      setStatus(t("Drop a tree, dataset, or project file to import it"));
      return;
    }
    try {
      const payloads = await readDroppedFiles(files);
      await importPayloads(payloads);
    } catch (error) {
      showCanvasError(t("Could not import dropped file: {message}", { message: error.message }));
    }
  }

  return { onDragOver, onDrop, openDatasetFiles, openFiles, openFilesAs, openRecentFile, readDroppedFiles };
}
