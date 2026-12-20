import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { addCollection, addFilesToCollection, appendCollections, emptyLibrary, filePathKey } from "../src/io/library.js";
import {
  archivedPaths, buildLibraryArchive, libraryArchiveName, readLibraryArchive, resolveArchivedPaths
} from "../src/io/libraryArchive.js";

const now = "2026-12-20T10:00:00.000Z";

function sampleLibrary() {
  let library = addCollection(emptyLibrary(), "Paper", { id: "c1", now });
  library = addCollection(library, "Course", { id: "c2", now });
  library = addFilesToCollection(library, "c1", [
    { path: "C:\\data\\a\\tree.nwk" },
    { path: "C:\\data\\b\\TREE.nwk" },
    { path: "C:\\data\\fig.biloba.toml" },
    { path: "github:me/trees/main/x.nwk" },
    { path: "C:\\data\\gone.nwk" }
  ], now);
  library = addFilesToCollection(library, "c2", [{ path: "c:\\DATA\\a\\tree.nwk" }, { path: "example:showcase", name: "showcase.toml" }], now);
  return library;
}

test("archive name uses the local date", () => {
  assert.equal(libraryArchiveName(new Date(2026, 0, 5)), "Biloba_library_2026-01-05.zip");
});

test("copies every file once, GitHub files and examples too, and numbers files with the same name", () => {
  const library = sampleLibrary();
  const paths = archivedPaths(library);
  assert.deepEqual(paths, [
    "C:\\data\\a\\tree.nwk", "C:\\data\\b\\TREE.nwk", "C:\\data\\fig.biloba.toml", "github:me/trees/main/x.nwk",
    "C:\\data\\gone.nwk", "example:showcase"
  ]);
  const contents = new Map([
    [filePathKey("C:\\data\\a\\tree.nwk"), "(a,b);"],
    [filePathKey("C:\\data\\b\\TREE.nwk"), "(c,d);"],
    [filePathKey("C:\\data\\fig.biloba.toml"), "[trees]\n"],
    [filePathKey("github:me/trees/main/x.nwk"), "(g,h);"],
    [filePathKey("example:showcase"), "notes = 'example'\n"]
  ]);
  const { bytes, fileCount } = buildLibraryArchive(library, contents);
  assert.equal(fileCount, 5);
  const entries = unzipSync(bytes);
  assert.deepEqual(Object.keys(entries).sort(), [
    "library.json", "library/", "library/TREE-2.nwk", "library/fig.biloba.toml", "library/showcase.toml",
    "library/tree.nwk", "library/x.nwk"
  ]);
  assert.equal(strFromU8(entries["library/TREE-2.nwk"]), "(c,d);");
  assert.equal(strFromU8(entries["library/x.nwk"]), "(g,h);");
  const index = JSON.parse(strFromU8(entries["library.json"]));
  assert.deepEqual(index.collections[0].files.map((file) => file.path), [
    "library/tree.nwk", "library/TREE-2.nwk", "library/fig.biloba.toml", "library/x.nwk", "C:\\data\\gone.nwk"
  ]);
  assert.deepEqual(index.collections[1].files.map((file) => file.path), ["library/tree.nwk", "library/showcase.toml"]);
});

test("reads an archive back and points entries at the unpacked files", () => {
  const library = sampleLibrary();
  const contents = new Map([[filePathKey("C:\\data\\a\\tree.nwk"), "(a,b);"]]);
  const archive = readLibraryArchive(buildLibraryArchive(library, contents).bytes);
  assert.deepEqual(archive.files, [{ name: "tree.nwk", content: "(a,b);" }]);
  const resolved = resolveArchivedPaths(archive.library, new Map([["tree.nwk", "D:\\new\\tree.nwk"]]));
  assert.equal(resolved.collections[0].files[0].path, "D:\\new\\tree.nwk");
  assert.equal(resolved.collections[1].files[0].path, "D:\\new\\tree.nwk");
  assert.equal(resolved.collections[1].files[1].path, "example:showcase", "not in the archive: keeps its path");
});

test("accepts an archive zipped again inside a folder, and skips unsafe names", () => {
  const index = JSON.stringify({ collections: [{ id: "c1", name: "A", files: [{ path: "library/t.nwk" }] }] });
  const bytes = zipSync({
    "Biloba_library/library.json": strToU8(index),
    "Biloba_library/library/t.nwk": strToU8("(a,b);"),
    "Biloba_library/library/sub/u.nwk": strToU8("(c,d);"),
    "Biloba_library/library/../v.nwk": strToU8("(e,f);")
  });
  const archive = readLibraryArchive(bytes);
  assert.deepEqual(archive.files.map((file) => file.name), ["t.nwk"]);
  assert.equal(archive.library.collections[0].name, "A");
});

test("refuses files that are not library archives", () => {
  assert.throws(() => readLibraryArchive(strToU8("not a zip")), /not a zip file/);
  assert.throws(() => readLibraryArchive(zipSync({ "tree.nwk": strToU8("(a,b);") })), /no library\.json/);
  assert.throws(() => readLibraryArchive(zipSync({ "library.json": strToU8("{") })), /cannot be read/);
});

test("appending keeps current collections and numbers taken names", () => {
  const current = addCollection(emptyLibrary(), "Paper", { id: "c1", now });
  const added = addCollection(addCollection(emptyLibrary(), "paper", { id: "c1", now }), "New", { id: "c9", now });
  const result = appendCollections(current, added);
  assert.deepEqual(result.collections.map((collection) => collection.name), ["Paper", "paper (2)", "New"]);
  assert.equal(result.collections[0].id, "c1");
  assert.notEqual(result.collections[1].id, "c1");
  assert.equal(appendCollections(current, emptyLibrary()), current);
});
