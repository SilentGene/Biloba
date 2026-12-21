import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addCollection,
  addFilesToCollection,
  collectionsWithFile,
  emptyLibrary,
  findCollection,
  moveCollection,
  normalizeLibrary,
  noteFileOpened,
  parseLibrary,
  relocateFile,
  removeCollection,
  removeFileFromCollection,
  renameCollection,
  serializeLibrary,
  sortedCollectionFiles
} from "../src/io/library.js";
import { exampleFiles, exampleLibraryFiles, findExample, isExamplePath } from "../src/examples.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { readProjectToml } from "../src/io/projectFile.js";
import { countLeaves } from "../src/model/tree.js";
import {
  libraryRecentLength, maxRecentFiles, normalizeRecentFiles, shownRecentFiles, startRecentLength
} from "../src/io/recentFiles.js";

const now = "2026-12-20T10:00:00.000Z";
const later = "2026-12-21T10:00:00.000Z";

function libraryWith(...names) {
  return names.reduce((library, name, index) => addCollection(library, name, { id: `c${index + 1}`, now }), emptyLibrary());
}

test("new collections go to the end with a clean name", () => {
  const library = addCollection(libraryWith("Paper"), "  Teaching \n trees ", { id: "c2", now });
  assert.deepEqual(library.collections.map((collection) => collection.name), ["Paper", "Teaching trees"]);
  assert.deepEqual(findCollection(library, "c2"), { id: "c2", name: "Teaching trees", createdAt: now, files: [] });
});

test("empty names and repeated ids change nothing", () => {
  const library = libraryWith("Paper");
  assert.equal(addCollection(library, "   "), library);
  assert.equal(addCollection(library, "Other", { id: "c1" }), library);
  assert.equal(renameCollection(library, "c1", " "), library);
  assert.equal(renameCollection(library, "c1", "Paper"), library);
  assert.equal(renameCollection(library, "missing", "New"), library);
});

test("collections are renamed and removed by id", () => {
  const library = libraryWith("Paper", "Teaching");
  const renamed = renameCollection(library, "c2", "Course");
  assert.deepEqual(renamed.collections.map((collection) => collection.name), ["Paper", "Course"]);
  assert.equal(renamed.collections[0], library.collections[0], "an unchanged collection keeps its object");
  assert.deepEqual(removeCollection(library, "c1").collections.map((collection) => collection.id), ["c2"]);
  assert.equal(removeCollection(library, "missing"), library);
});

test("dragging moves a collection to the given place", () => {
  const library = libraryWith("A", "B", "C", "D");
  const order = (value) => value.collections.map((collection) => collection.name).join("");
  assert.equal(order(moveCollection(library, "c1", 2)), "BCAD");
  assert.equal(order(moveCollection(library, "c4", 0)), "DABC");
  assert.equal(order(moveCollection(library, "c2", 99)), "ACDB");
  assert.equal(order(moveCollection(library, "c3", -5)), "CABD");
  assert.equal(moveCollection(library, "c2", 1), library);
  assert.equal(moveCollection(library, "c2", Number.NaN), library);
  assert.equal(moveCollection(library, "missing", 0), library);
});

test("a file can be in several collections, once in each", () => {
  let library = libraryWith("Paper", "Teaching");
  const file = { path: "D:\\trees\\16S.treefile", name: "16S.treefile", type: "newick", leafCount: 312, nodeCount: 621 };
  library = addFilesToCollection(library, "c1", [file], now);
  library = addFilesToCollection(library, "c2", [file], now);
  assert.deepEqual(collectionsWithFile(library, "d:\\TREES\\16s.treefile"), ["c1", "c2"]);
  assert.equal(addFilesToCollection(library, "c1", [{ ...file, path: "D:\\TREES\\16S.treefile" }], later), library);
  assert.deepEqual(findCollection(library, "c1").files, [{ ...file, addedAt: now, openedAt: null }]);

  const removed = removeFileFromCollection(library, "c1", file.path);
  assert.deepEqual(collectionsWithFile(removed, file.path), ["c2"]);
  assert.equal(removeFileFromCollection(removed, "c1", file.path), removed);
});

test("added files without details get their name and type from the path", () => {
  const library = addFilesToCollection(libraryWith("Paper"), "c1", [
    { path: "github:lab/trees/figs/fig3.biloba.toml" },
    { path: "/home/me/tree.nwk" },
    { path: "/home/me/tree.nwk" },
    { path: "  " }
  ], now);
  assert.deepEqual(findCollection(library, "c1").files.map(({ name, type, leafCount }) => ({ name, type, leafCount })), [
    { name: "fig3.biloba.toml", type: "toml", leafCount: null },
    { name: "tree.nwk", type: "newick", leafCount: null }
  ]);
});

test("opening a file updates it in every collection that holds it", () => {
  let library = libraryWith("Paper", "Teaching", "Other");
  library = addFilesToCollection(library, "c1", [{ path: "C:\\a.toml" }, { path: "C:\\b.nwk" }], now);
  library = addFilesToCollection(library, "c2", [{ path: "C:\\a.toml" }], now);
  const opened = noteFileOpened(library, { path: "c:\\A.toml", name: "a.toml", type: "toml", leafCount: 40, nodeCount: 79 }, later);
  for (const id of ["c1", "c2"]) {
    const entry = findCollection(opened, id).files.find((file) => file.path === "C:\\a.toml");
    assert.equal(entry.openedAt, later);
    assert.equal(entry.leafCount, 40);
    assert.equal(entry.addedAt, now);
  }
  assert.equal(findCollection(opened, "c1").files[1], findCollection(library, "c1").files[1]);
  assert.equal(opened.collections[2], library.collections[2]);
  assert.equal(noteFileOpened(library, { path: "C:\\elsewhere.nwk" }, later), library);
});

test("files list last opened first, never opened ones by when they were added", () => {
  let library = addFilesToCollection(libraryWith("Paper"), "c1", [{ path: "/old.nwk" }], "2026-01-01T00:00:00.000Z");
  library = addFilesToCollection(library, "c1", [{ path: "/new.nwk" }], "2026-06-01T00:00:00.000Z");
  library = addFilesToCollection(library, "c1", [{ path: "/opened.nwk" }], "2025-01-01T00:00:00.000Z");
  library = noteFileOpened(library, { path: "/opened.nwk" }, later);
  assert.deepEqual(sortedCollectionFiles(findCollection(library, "c1")).map((file) => file.path), ["/opened.nwk", "/new.nwk", "/old.nwk"]);
});

test("a located file gets its new path everywhere, without doubles", () => {
  let library = libraryWith("Paper", "Teaching");
  library = addFilesToCollection(library, "c1", [{ path: "/data/old.nwk", leafCount: 10 }], now);
  library = addFilesToCollection(library, "c2", [{ path: "/data/old.nwk" }, { path: "/data/new.nwk" }], now);
  const moved = relocateFile(library, "/data/old.nwk", { path: "/data/new.nwk" });
  assert.deepEqual(findCollection(moved, "c1").files.map(({ path, name, leafCount }) => ({ path, name, leafCount })), [
    { path: "/data/new.nwk", name: "new.nwk", leafCount: 10 }
  ]);
  assert.deepEqual(findCollection(moved, "c2").files.map((file) => file.path), ["/data/new.nwk"]);
  assert.equal(relocateFile(library, "/nowhere.nwk", { path: "/data/new.nwk" }), library);
});

test("library.json round-trips and bad entries are dropped", () => {
  let library = addFilesToCollection(libraryWith("Paper", "Teaching"), "c1", [{ path: "C:\\a.toml", leafCount: 5 }], now);
  library = noteFileOpened(library, { path: "C:\\a.toml" }, later);
  assert.deepEqual(parseLibrary(serializeLibrary(library)), library);

  assert.deepEqual(parseLibrary(""), emptyLibrary());
  assert.deepEqual(parseLibrary("  \n"), emptyLibrary());
  assert.deepEqual(parseLibrary("[]"), emptyLibrary());
  assert.throws(() => parseLibrary("{ not json"));

  const read = normalizeLibrary({
    collections: [
      { id: "x", name: "Kept", createdAt: "yesterday", files: [{ path: "/a.nwk", leafCount: "7" }, { name: "no path" }, { path: "/A.NWK" }] },
      { id: "x", name: "Same id", files: "none" },
      { name: "   " },
      null
    ]
  }, now);
  assert.equal(read.collections.length, 2);
  assert.deepEqual(read.collections[0], {
    id: "x",
    name: "Kept",
    createdAt: now,
    files: [{ path: "/a.nwk", name: "a.nwk", type: "newick", nodeCount: null, leafCount: null, addedAt: now, openedAt: null }]
  });
  assert.notEqual(read.collections[1].id, "x");
  assert.deepEqual(read.collections[1].files, []);
});

test("the Examples collection names each example by a path that finds it again", () => {
  const files = exampleLibraryFiles();
  assert.equal(files.length, exampleFiles.length);
  for (const file of files) {
    assert.ok(isExamplePath(file.path));
    assert.equal(findExample(file.path)?.fileName, file.name);
  }
  // Kept in library.json like any other file, and read back the same.
  const library = addFilesToCollection(addCollection(emptyLibrary(), "Examples", { id: "examples", now }), "examples", files, now);
  assert.deepEqual(parseLibrary(serializeLibrary(library)), library);
  assert.equal(findExample("example:no-longer-there"), null);
  assert.equal(findExample("D:/trees/example:showcase"), null);
});

test("each example's leafCount, shown in the Library, is the tips of all its trees", () => {
  for (const example of exampleFiles) {
    const text = readFileSync(new URL(`../examples/showcase/${example.fileName}`, import.meta.url), "utf8");
    const tips = readProjectToml(text).trees.reduce((sum, tree) => sum + countLeaves(cachedNewickTree(tree.newick)), 0);
    assert.equal(example.leafCount, tips, example.id);
  }
});

test("Recent keeps the files opened last, without repeats", () => {
  const paths = ["D:/t/a.nwk", "D:/t/b.nwk", "d:/T/A.nwk", ...Array.from({ length: 25 }, (_, index) => `D:/t/${index}.nwk`)];
  const recent = normalizeRecentFiles(paths.map((path) => ({ path })));
  assert.equal(recent.length, maxRecentFiles);
  assert.deepEqual(recent.slice(0, 4).map((file) => file.name), ["a.nwk", "b.nwk", "0.nwk", "1.nwk"]);
});

test("Recent lists leave out the files open now", () => {
  const recent = normalizeRecentFiles(Array.from({ length: 14 }, (_, index) => ({ path: `D:/t/${index}.nwk` })));
  const open = ["d:/T/0.nwk", "D:/t/2.nwk"];
  const library = shownRecentFiles(recent, open, libraryRecentLength);
  assert.deepEqual(library.map((file) => file.name), ["1", 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => `${n}.nwk`));
  const start = shownRecentFiles(recent, open, startRecentLength);
  assert.deepEqual(start.map((file) => file.name), ["1.nwk", "3.nwk", "4.nwk", "5.nwk", "6.nwk"]);
  assert.equal(shownRecentFiles(recent, [], startRecentLength).length, 5);
});
