import test from "node:test";
import assert from "node:assert/strict";
import { exampleCollectionId, exampleFiles, exampleLibraryFiles } from "../src/examples.js";
import { hasNewExamples, libraryExamplesStorageKey, rememberExamples, restoreExamples } from "../src/exampleUpdates.js";
import {
  addCollection, addFilesToCollection, emptyLibrary, findCollection, removeFileFromCollection, renameCollection
} from "../src/io/library.js";

const now = "2026-12-20T10:00:00.000Z";
const later = "2026-12-25T10:00:00.000Z";
const allPaths = exampleLibraryFiles().map((file) => file.path);

function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}

test("new examples are noticed once", () => {
  const storage = memoryStorage();
  assert.equal(hasNewExamples(storage), true, "no list yet, as after v0.7.0");
  rememberExamples(storage);
  assert.equal(hasNewExamples(storage), false);
  const key = libraryExamplesStorageKey;
  const ids = exampleFiles.map((example) => example.id);
  storage.setItem(key, JSON.stringify(ids.slice(1)));
  assert.equal(hasNewExamples(storage), true);
  storage.setItem(key, "{ not json");
  assert.equal(hasNewExamples(storage), true);
});

test("an update puts missing examples back and keeps the rest of the collection", () => {
  let library = restoreExamples(emptyLibrary(), "Examples", now);
  library = renameCollection(library, exampleCollectionId, "My examples");
  library = addFilesToCollection(library, exampleCollectionId, [{ path: "D:/own.nwk" }], now);
  library = removeFileFromCollection(library, exampleCollectionId, allPaths[0]);
  const restored = findCollection(restoreExamples(library, "Examples", later), exampleCollectionId);
  assert.equal(restored.name, "My examples");
  assert.deepEqual(restored.files.map((file) => file.path), [...allPaths.slice(1), "D:/own.nwk", allPaths[0]]);
  assert.equal(restored.files[0].addedAt, now);
  assert.equal(restored.files.at(-1).addedAt, later);
});

test("an update makes a deleted Examples collection again, after the user's own", () => {
  const library = addCollection(emptyLibrary(), "Paper", { id: "c1", now });
  const restored = restoreExamples(library, "Examples", later);
  assert.deepEqual(restored.collections.map((collection) => collection.name), ["Paper", "Examples"]);
  assert.deepEqual(restored.collections[1].files.map((file) => file.path), allPaths);
  assert.equal(restoreExamples(restored, "Examples", later), restored, "nothing to add changes nothing");
});
