// Files stored in a GitHub repository are addressed as "github:owner/repo/path/to/file.toml".
// The same string is used as the file path of a tree tab and in the recent files list, so
// opening, Ctrl+S and Recent work for them like for local files.

const prefix = "github:";

/** @param {unknown} path */
export function isGitHubPath(path) {
  return typeof path === "string" && path.startsWith(prefix);
}

/** @param {string} repo "owner/name" @param {string} path path inside the repository */
export function gitHubPath(repo, path) {
  return `${prefix}${repo}/${String(path || "").replace(/^\/+/, "")}`;
}

/** @param {string} fullPath @returns {{ repo: string, path: string } | null} */
export function parseGitHubPath(fullPath) {
  if (!isGitHubPath(fullPath)) return null;
  const parts = fullPath.slice(prefix.length).split("/");
  if (parts.length < 3 || !parts[0] || !parts[1]) return null;
  const path = parts.slice(2).join("/");
  return path ? { repo: `${parts[0]}/${parts[1]}`, path } : null;
}

/** @param {string} folder @param {string} name */
export function joinRepoPath(folder, name) {
  const cleanFolder = String(folder || "").replace(/^\/+|\/+$/g, "");
  const cleanName = String(name || "").trim().replace(/^\/+/, "");
  return cleanFolder ? `${cleanFolder}/${cleanName}` : cleanName;
}

/** @param {string} path @returns {string} the parent folder ("" at the repository root) */
export function parentRepoFolder(path) {
  const clean = String(path || "").replace(/^\/+|\/+$/g, "");
  const index = clean.lastIndexOf("/");
  return index < 0 ? "" : clean.slice(0, index);
}

const openableExtensions = [
  ".toml", ".biloba", ".nwk", ".newick", ".tree", ".treefile", ".tre", ".nex", ".nexus", ".nxs",
  ".phyloxml", ".nexml", ".xml", ".json", ".txt"
];

/** Files Biloba can open, shown in the GitHub file browser. @param {string} name */
export function isOpenableRepoFile(name) {
  const lower = String(name || "").toLowerCase();
  return openableExtensions.some((extension) => lower.endsWith(extension));
}

/**
 * The file name for saving a project: trims it, refuses folders and empty names, and adds
 * ".biloba.toml" unless it already ends with .toml.
 * @param {string} name
 */
export function projectFileNameForRepo(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed || /[\\:*?"<>|]/.test(trimmed) || trimmed.split("/").some((part) => !part || part === "." || part === "..")) {
    return null;
  }
  return /\.toml$/i.test(trimmed) ? trimmed : `${trimmed}.biloba.toml`;
}

/**
 * A name for a new folder: one path segment, without characters that are awkward in file
 * names on Windows or in Git. Returns the trimmed name, or null if it cannot be used.
 * @param {string} name
 */
export function repoFolderName(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed || trimmed === "." || trimmed === ".." || /[\\/:*?"<>|]/.test(trimmed) || [...trimmed].some((char) => char.charCodeAt(0) < 32)) {
    return null;
  }
  return trimmed;
}
