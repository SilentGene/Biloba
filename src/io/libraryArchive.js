import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { msg } from "../i18nCore.js";
import { filePathKey, normalizeLibrary, serializeLibrary } from "./library.js";

// A Biloba library archive (Library window → Export / Import): a zip holding
//   library/        a copy of every local file of the collections, each once
//   library.json    the collections, as the app's library.json, where a copied file's path is
//                   "library/<name>" (relative to the archive)
// Every file is copied: local files, files in a GitHub repository (read through the user's
// GitHub sign-in) and the examples, so the archive holds the trees themselves. A file that could
// not be read keeps its original path, so the entry is still there (marked "File not found" if it
// cannot be found on the computer the archive is imported on).

export const archiveFolder = "library";
export const archiveIndex = "library.json";

/** Biloba_library_YYYY-MM-DD.zip, by the local date. @param {Date} [date] */
export function libraryArchiveName(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `Biloba_library_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}

function fileNameOf(path) {
  return String(path).split(/[\\/]/).pop() || "tree";
}

// The name a file gets in the archive: its name in the collection (an example's path,
// "example:<id>", is no file name), without characters that are not allowed in file names.
function archiveNameOf(file) {
  const name = String(file.name || fileNameOf(file.path)).split(/[\\/]/).pop()
    .replace(/[:*?"<>|]/g, "_").replace(/\p{Cc}/gu, "_").trim().replace(/\.+$/, "");
  return name && name !== "." && name !== ".." ? name : "tree";
}

// "tree.nwk" → "tree-2.nwk"; a project's ".biloba.toml" stays together.
function numberedName(name, number) {
  const match = /^(.+?)((?:\.biloba)?\.[^.\s]+)?$/.exec(name);
  const stem = match?.[1] || name;
  return `${stem}-${number}${match?.[2] || ""}`;
}

/**
 * The paths of a library that an archive copies: the files of the collections, each once (paths
 * compared as Recent does, without case), in list order.
 * @param {import("./library.js").Library} library
 * @returns {string[]}
 */
export function archivedPaths(library) {
  const paths = new Map();
  for (const collection of library.collections) {
    for (const file of collection.files) {
      const key = filePathKey(file.path);
      if (!paths.has(key)) paths.set(key, file.path);
    }
  }
  return [...paths.values()];
}

/**
 * Builds the zip of a library.
 * @param {import("./library.js").Library} library
 * @param {Map<string, string>} contents the text of each copied file, by filePathKey of its path;
 *   a file that is not in it is left out and keeps its path
 * @returns {{ bytes: Uint8Array, fileCount: number }}
 */
export function buildLibraryArchive(library, contents) {
  const taken = new Set();
  const archivedNames = new Map();
  /** @type {Record<string, Uint8Array>} */
  const entries = { [`${archiveFolder}/`]: new Uint8Array(0) };
  for (const collection of library.collections) {
    for (const file of collection.files) {
      const key = filePathKey(file.path);
      if (archivedNames.has(key) || !contents.has(key)) continue;
      const base = archiveNameOf(file);
      let name = base;
      for (let number = 2; taken.has(name.toLowerCase()); number += 1) name = numberedName(base, number);
      taken.add(name.toLowerCase());
      archivedNames.set(key, name);
      entries[`${archiveFolder}/${name}`] = strToU8(contents.get(key));
    }
  }
  const index = {
    collections: library.collections.map((collection) => ({
      ...collection,
      files: collection.files.map((file) => {
        const name = archivedNames.get(filePathKey(file.path));
        return name ? { ...file, path: `${archiveFolder}/${name}` } : file;
      })
    }))
  };
  entries[archiveIndex] = strToU8(serializeLibrary(index));
  return { bytes: zipSync(entries, { level: 6 }), fileCount: archivedNames.size };
}

/**
 * Reads a library archive. library.json may also be inside one folder (an archive that was
 * unpacked and zipped again). Only plain file names directly in its library/ folder are taken.
 * @param {Uint8Array} bytes
 * @returns {{ library: import("./library.js").Library, files: { name: string, content: string }[] }}
 */
export function readLibraryArchive(bytes) {
  let entries;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new Error(msg("This is not a zip file"));
  }
  const indexPath = Object.keys(entries)
    .filter((path) => path === archiveIndex || path.endsWith(`/${archiveIndex}`))
    .sort((a, b) => a.split("/").length - b.split("/").length)[0];
  if (!indexPath || indexPath.split("/").length > 2) {
    throw new Error(msg("This zip file is not a Biloba library: it has no library.json"));
  }
  let library;
  try {
    library = normalizeLibrary(JSON.parse(strFromU8(entries[indexPath])));
  } catch {
    throw new Error(msg("The library.json of this zip file cannot be read"));
  }
  const prefix = `${indexPath.slice(0, -archiveIndex.length)}${archiveFolder}/`;
  const files = Object.entries(entries)
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, data]) => ({ name: path.slice(prefix.length), data }))
    .filter(({ name }) => name && !/[\\/]/.test(name) && name !== "." && name !== "..")
    .map(({ name, data }) => ({ name, content: strFromU8(data) }));
  return { library, files };
}

/**
 * Points the entries of copied files at where they were unpacked; entries of files that are not
 * in the archive keep their path.
 * @param {import("./library.js").Library} library as readLibraryArchive returns it
 * @param {Map<string, string>} unpacked the new path of each archive file, by its name
 * @returns {import("./library.js").Library}
 */
export function resolveArchivedPaths(library, unpacked) {
  const prefix = `${archiveFolder}/`;
  return {
    collections: library.collections.map((collection) => ({
      ...collection,
      files: collection.files.map((file) => {
        if (!file.path.startsWith(prefix)) return file;
        const path = unpacked.get(file.path.slice(prefix.length));
        return path ? { ...file, path, name: fileNameOf(path) } : file;
      })
    }))
  };
}
