import { inferImportFormat } from "./formats.js";
import { t } from "../i18nCore.js";

export const recentFilesStorageKey = "biloba.recentFiles";

export const maxRecentFiles = 6;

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
