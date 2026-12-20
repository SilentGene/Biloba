import { inferImportFormat } from "./formats.js";
import { t } from "../i18nCore.js";

export const recentFilesStorageKey = "biloba.recentFiles";

// Recent keeps more files than it lists, so that the list is still full without the files open now.
export const maxRecentFiles = 20;

// How many recent files the Library window and the start page list.
export const libraryRecentLength = 10;
export const startRecentLength = 5;

export function normalizeRecentFiles(items) {
  if (!Array.isArray(items)) return [];
  const seenPaths = new Set();
  return items
    .filter((item) => item && typeof item.path === "string" && item.path.trim())
    .map((item) => ({
      path: item.path,
      name: item.name || item.path.split(/[\\/]/).pop() || item.path,
      type: item.type || inferImportFormat({ name: item.name || item.path, ext: "", content: "" }, "auto"),
      nodeCount: Number.isFinite(item.nodeCount) ? item.nodeCount : null,
      leafCount: Number.isFinite(item.leafCount) ? item.leafCount : null,
      openedAt: item.openedAt || new Date().toISOString()
    }))
    .filter((item) => {
      const key = item.path.toLowerCase();
      if (seenPaths.has(key)) return false;
      seenPaths.add(key);
      return true;
    })
    .slice(0, maxRecentFiles);
}

// The recent files after the user located a moved file: its entry gets the new path.
export function relocateRecentFile(items, oldPath, file) {
  const oldKey = String(oldPath || "").toLowerCase();
  return normalizeRecentFiles(items.map((item) => (
    item.path.toLowerCase() === oldKey
      ? { ...item, path: file.path, name: file.name || file.path.split(/[\\/]/).pop() || file.path }
      : item
  )));
}

// The recent files to list: at most `limit`, leaving out those open now (`openPaths`), which the
// Library window lists under "Open now".
export function shownRecentFiles(items, openPaths, limit) {
  const open = new Set([...openPaths].map((path) => String(path).toLowerCase()));
  return items.filter((item) => !open.has(item.path.toLowerCase())).slice(0, limit);
}

export function readRecentFiles() {
  try {
    return normalizeRecentFiles(JSON.parse(window.localStorage?.getItem(recentFilesStorageKey) || "[]"));
  } catch {
    return [];
  }
}

export function writeRecentFiles(items) {
  window.localStorage?.setItem(recentFilesStorageKey, JSON.stringify(normalizeRecentFiles(items)));
}

export function formatLeafCount(count) {
  return Number.isFinite(count) ? t("Leaves: {count}", { count: count.toLocaleString() }) : t("Leaves: unknown");
}

export function formatRecentOpenedDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("Unknown date");
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function recentFileFolderPath(path) {
  const normalized = String(path || "").replace(/[\\/]+$/, "");
  const separatorIndex = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  return separatorIndex >= 0 ? normalized.slice(0, separatorIndex) : "";
}

// A folder split before its last folder, so that the start can be cut with an ellipsis while the
// last folder stays whole: C:\data\trees → "C:\data" and "\trees".
export function splitFolderPath(folderPath) {
  const text = String(folderPath || "");
  const separatorIndex = Math.max(text.lastIndexOf("\\"), text.lastIndexOf("/"));
  return separatorIndex > 0 ? [text.slice(0, separatorIndex), text.slice(separatorIndex)] : ["", text];
}

export function abbreviateRecentFolderPath(path, maxLength = 80) {
  const folderPath = recentFileFolderPath(path);
  const characters = [...folderPath];
  if (characters.length <= maxLength) return folderPath;

  const separatorIndex = Math.max(folderPath.lastIndexOf("\\"), folderPath.lastIndexOf("/"));
  if (separatorIndex < 0) return `${characters.slice(0, maxLength - 3).join("")}...`;

  const suffix = folderPath.slice(separatorIndex);
  const suffixCharacters = [...suffix];
  const prefixLength = Math.max(1, maxLength - suffixCharacters.length - 3);
  return `${characters.slice(0, prefixLength).join("")}...${suffix}`;
}
