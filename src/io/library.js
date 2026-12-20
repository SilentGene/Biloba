import { inferImportFormat } from "./formats.js";

// The tree library (the Library window): the user's collections of tree and project files,
// kept until the user removes them, unlike Recent. A collection lists files by path (a local
// path or "github:owner/repo/path"); one file may be in several collections. The order of
// `collections` is the order shown: a new collection goes to the end, dragging moves it.
// The desktop app stores it as library.json in its config folder (src-tauri/src/library.rs);
// the web version has no collections. All functions here return a new library and keep the
// parts they do not change, and return the same library when nothing changes.

/**
 * @typedef {object} LibraryFile
 * @property {string} path
 * @property {string} name
 * @property {string} type Import format (io/formats.js `inferImportFormat`).
 * @property {number | null} nodeCount
 * @property {number | null} leafCount
 * @property {string} addedAt ISO time the file was put in the collection.
 * @property {string | null} openedAt ISO time it was last opened (null until then).
 */

/**
 * @typedef {object} LibraryCollection
 * @property {string} id
 * @property {string} name
 * @property {string} createdAt ISO time.
 * @property {LibraryFile[]} files
 */

/** @typedef {{ collections: LibraryCollection[] }} Library */

/**
 * The file details a collection keeps, as `rememberRecentFile` also gets them.
 * @typedef {object} LibraryFileInfo
 * @property {string} path
 * @property {string} [name]
 * @property {string} [type]
 * @property {number | null} [nodeCount]
 * @property {number | null} [leafCount]
 * @property {string | null} [openedAt]
 */

/** @returns {Library} */
export function emptyLibrary() {
  return { collections: [] };
}

/** Paths are compared without case, as Recent does. @param {string} path */
export function filePathKey(path) {
  return String(path || "").toLowerCase();
}

/** @param {unknown} name */
export function cleanCollectionName(name) {
  return String(name ?? "").replace(/\s+/g, " ").trim();
}

function fileNameOf(path) {
  return path.split(/[\\/]/).pop() || path;
}

function countOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

function isoOrNull(value) {
  return typeof value === "string" && !Number.isNaN(new Date(value).getTime()) ? value : null;
}

/** @param {any} item @param {string} now @returns {LibraryFile | null} */
function normalizeFile(item, now) {
  if (!item || typeof item.path !== "string" || !item.path.trim()) return null;
  const name = typeof item.name === "string" && item.name ? item.name : fileNameOf(item.path);
  return {
    path: item.path,
    name,
    type: typeof item.type === "string" && item.type
      ? item.type
      : inferImportFormat({ name, ext: "", content: "" }, "auto"),
    nodeCount: countOrNull(item.nodeCount),
    leafCount: countOrNull(item.leafCount),
    addedAt: isoOrNull(item.addedAt) || now,
    openedAt: isoOrNull(item.openedAt)
  };
}

/** @param {LibraryFile[]} files */
function withoutDuplicatePaths(files) {
  const seen = new Set();
  return files.filter((file) => {
    const key = filePathKey(file.path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Reads a library from stored JSON data, dropping what it cannot use: collections without a
 * name, files without a path, and repeated paths in one collection (the first is kept).
 * @param {unknown} value
 * @param {string} [now] the time given to entries that have none
 * @returns {Library}
 */
export function normalizeLibrary(value, now = new Date().toISOString()) {
  const items = Array.isArray(/** @type {any} */ (value)?.collections) ? /** @type {any} */ (value).collections : [];
  const ids = new Set();
  const collections = [];
  for (const item of items) {
    const name = cleanCollectionName(item?.name);
    if (!name) continue;
    let id = typeof item.id === "string" && item.id ? item.id : "";
    if (!id || ids.has(id)) id = crypto.randomUUID();
    ids.add(id);
    const files = Array.isArray(item.files) ? item.files.map((file) => normalizeFile(file, now)).filter(Boolean) : [];
    collections.push({ id, name, createdAt: isoOrNull(item.createdAt) || now, files: withoutDuplicatePaths(files) });
  }
  return { collections };
}

/**
 * Parses library.json. Empty or missing text is an empty library; text that is not JSON
 * throws (the desktop side sets such a file aside before it gets here).
 * @param {string | null | undefined} text
 * @returns {Library}
 */
export function parseLibrary(text) {
  if (!text || !text.trim()) return emptyLibrary();
  return normalizeLibrary(JSON.parse(text));
}

/** @param {Library} library */
export function serializeLibrary(library) {
  return `${JSON.stringify(library, null, 2)}\n`;
}

/** @param {Library} library @param {string} id */
export function findCollection(library, id) {
  return library.collections.find((collection) => collection.id === id) || null;
}

/**
 * Adds a collection at the end. An empty name changes nothing.
 * @param {Library} library @param {string} name
 * @param {{ id?: string, now?: string }} [options]
 * @returns {Library}
 */
export function addCollection(library, name, { id = crypto.randomUUID(), now = new Date().toISOString() } = {}) {
  const cleanName = cleanCollectionName(name);
  if (!cleanName || findCollection(library, id)) return library;
  return { collections: [...library.collections, { id, name: cleanName, createdAt: now, files: [] }] };
}

function mapCollection(library, id, change) {
  let changed = false;
  const collections = library.collections.map((collection) => {
    if (collection.id !== id) return collection;
    const next = change(collection);
    if (next !== collection) changed = true;
    return next;
  });
  return changed ? { collections } : library;
}

/**
 * Adds the collections of another library (an imported archive) after the current ones. One
 * whose name is taken gets a number ("Paper (2)"); ids that are taken are made new.
 * @param {Library} library @param {Library} added
 * @returns {Library}
 */
export function appendCollections(library, added) {
  if (!added.collections.length) return library;
  const ids = new Set(library.collections.map((collection) => collection.id));
  const names = new Set(library.collections.map((collection) => collection.name.toLowerCase()));
  const collections = added.collections.map((collection) => {
    let id = collection.id;
    if (ids.has(id)) id = crypto.randomUUID();
    ids.add(id);
    let name = collection.name;
    for (let number = 2; names.has(name.toLowerCase()); number += 1) name = `${collection.name} (${number})`;
    names.add(name.toLowerCase());
    return { ...collection, id, name };
  });
  return { collections: [...library.collections, ...collections] };
}

/** @param {Library} library @param {string} id @param {string} name @returns {Library} */
export function renameCollection(library, id, name) {
  const cleanName = cleanCollectionName(name);
  if (!cleanName) return library;
  return mapCollection(library, id, (collection) => (
    collection.name === cleanName ? collection : { ...collection, name: cleanName }
  ));
}

/** Removes a collection (only the list: the files stay where they are). @param {Library} library @param {string} id */
export function removeCollection(library, id) {
  const collections = library.collections.filter((collection) => collection.id !== id);
  return collections.length === library.collections.length ? library : { collections };
}

/**
 * Moves a collection so that it ends up at `toIndex` (dragging it in the list).
 * @param {Library} library @param {string} id @param {number} toIndex
 * @returns {Library}
 */
export function moveCollection(library, id, toIndex) {
  const from = library.collections.findIndex((collection) => collection.id === id);
  if (from < 0 || !Number.isFinite(toIndex)) return library;
  const to = Math.max(0, Math.min(library.collections.length - 1, Math.trunc(toIndex)));
  if (to === from) return library;
  const collections = [...library.collections];
  const [moved] = collections.splice(from, 1);
  collections.splice(to, 0, moved);
  return { collections };
}

/**
 * Adds files to a collection; files it already holds stay as they are.
 * @param {Library} library @param {string} id
 * @param {LibraryFileInfo[]} files
 * @param {string} [now]
 * @returns {Library}
 */
export function addFilesToCollection(library, id, files, now = new Date().toISOString()) {
  return mapCollection(library, id, (collection) => {
    const held = new Set(collection.files.map((file) => filePathKey(file.path)));
    const added = withoutDuplicatePaths(
      files.map((file) => normalizeFile({ ...file, addedAt: now }, now)).filter(Boolean)
    ).filter((file) => !held.has(filePathKey(file.path)));
    return added.length ? { ...collection, files: [...collection.files, ...added] } : collection;
  });
}

/** @param {Library} library @param {string} id @param {string} path @returns {Library} */
export function removeFileFromCollection(library, id, path) {
  const key = filePathKey(path);
  return mapCollection(library, id, (collection) => {
    const files = collection.files.filter((file) => filePathKey(file.path) !== key);
    return files.length === collection.files.length ? collection : { ...collection, files };
  });
}

/** The ids of the collections that hold a file, in list order. @param {Library} library @param {string} path */
export function collectionsWithFile(library, path) {
  const key = filePathKey(path);
  return library.collections
    .filter((collection) => collection.files.some((file) => filePathKey(file.path) === key))
    .map((collection) => collection.id);
}

/**
 * Updates a file in every collection that holds it, after it was opened or saved: its name,
 * type and counts, and its opened time.
 * @param {Library} library
 * @param {LibraryFileInfo} info
 * @param {string} [now]
 * @returns {Library}
 */
export function noteFileOpened(library, info, now = new Date().toISOString()) {
  if (!info?.path) return library;
  const key = filePathKey(info.path);
  let changed = false;
  const collections = library.collections.map((collection) => {
    const index = collection.files.findIndex((file) => filePathKey(file.path) === key);
    if (index < 0) return collection;
    changed = true;
    const file = collection.files[index];
    const updated = {
      ...file,
      name: info.name || file.name,
      type: info.type || file.type,
      nodeCount: Number.isFinite(info.nodeCount) ? info.nodeCount : file.nodeCount,
      leafCount: Number.isFinite(info.leafCount) ? info.leafCount : file.leafCount,
      openedAt: now
    };
    const files = [...collection.files];
    files[index] = updated;
    return { ...collection, files };
  });
  return changed ? { collections } : library;
}

/**
 * Points every entry of a moved or renamed file at its new path (the user located it). In a
 * collection that already holds the new path, the old entry is dropped instead.
 * @param {Library} library @param {string} oldPath
 * @param {LibraryFileInfo} info the file at its new path
 * @returns {Library}
 */
export function relocateFile(library, oldPath, info) {
  if (!info?.path) return library;
  const oldKey = filePathKey(oldPath);
  const newKey = filePathKey(info.path);
  let changed = false;
  const collections = library.collections.map((collection) => {
    const index = collection.files.findIndex((file) => filePathKey(file.path) === oldKey);
    if (index < 0) return collection;
    changed = true;
    const holdsNew = oldKey !== newKey && collection.files.some((file) => filePathKey(file.path) === newKey);
    if (holdsNew) return { ...collection, files: collection.files.filter((_, fileIndex) => fileIndex !== index) };
    const file = collection.files[index];
    const files = [...collection.files];
    files[index] = {
      ...file,
      path: info.path,
      name: info.name || fileNameOf(info.path),
      type: info.type || file.type,
      nodeCount: Number.isFinite(info.nodeCount) ? info.nodeCount : file.nodeCount,
      leafCount: Number.isFinite(info.leafCount) ? info.leafCount : file.leafCount
    };
    return { ...collection, files };
  });
  return changed ? { collections } : library;
}

function fileTime(file) {
  const time = new Date(file.openedAt || file.addedAt).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/**
 * A collection's files as listed: last opened first, files never opened by when they were added.
 * @param {LibraryCollection} collection
 * @returns {LibraryFile[]}
 */
export function sortedCollectionFiles(collection) {
  return [...collection.files].sort((a, b) => fileTime(b) - fileTime(a));
}
