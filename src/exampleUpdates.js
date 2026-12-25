import { exampleCollectionId, exampleFiles, exampleLibraryFiles } from "./examples.js";
import { addCollection, addFilesToCollection } from "./io/library.js";

// A version of Biloba that brings new examples puts all examples back into the user's Examples
// collection, also those (or the whole collection) the user deleted: the author's decision. Which
// examples the library has been given is kept in localStorage, so this happens once per update and
// what the user deletes afterwards stays deleted. v0.7.0 kept no such list, so none counts as an update.

export const libraryExamplesStorageKey = "biloba.libraryExamples";

/** Whether this version has an example the library was never given. */
export function hasNewExamples(storage = globalThis.localStorage) {
  let known = [];
  try {
    known = JSON.parse(storage?.getItem(libraryExamplesStorageKey) || "[]");
  } catch {
    // Unreadable: as if no example was given yet.
  }
  return exampleFiles.some((example) => !Array.isArray(known) || !known.includes(example.id));
}

/** Notes that the library has been given all examples of this version. */
export function rememberExamples(storage = globalThis.localStorage) {
  try {
    storage?.setItem(libraryExamplesStorageKey, JSON.stringify(exampleFiles.map((example) => example.id)));
  } catch {
    // Not kept (storage full or blocked): the examples are put back again at the next start.
  }
}

/**
 * The library with every example in its Examples collection, which is made again at the end when
 * it is gone. A renamed collection keeps its name, and files already in it stay as they are.
 * @param {import("./io/library.js").Library} library
 * @param {string} name for a new collection
 * @param {string} [now]
 * @returns {import("./io/library.js").Library}
 */
export function restoreExamples(library, name, now = new Date().toISOString()) {
  const withCollection = addCollection(library, name, { id: exampleCollectionId, now });
  return addFilesToCollection(withCollection, exampleCollectionId, exampleLibraryFiles(), now);
}
