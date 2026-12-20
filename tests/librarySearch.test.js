import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addCollection, addFilesToCollection, emptyLibrary } from "../src/io/library.js";
import { highlightParts, isProjectPath, libraryFiles, notesSnippet, searchLibrary, searchTerms } from "../src/io/librarySearch.js";
import { projectToToml, readProjectNotes, readProjectToml } from "../src/io/projectFile.js";

const project = (notes) => projectToToml({ trees: [{ name: "tree", newick: "(a,b);" }], settings: {}, datasets: [], legends: [], notes });

test("the notes of a project are read from the start of its file", () => {
  const notes = "Cyanobacteria, draft 2\n[1] Smith 2024\n  indented line";
  const text = project(notes);
  assert.equal(readProjectNotes(text), notes);
  // The desktop app stops reading before [trees].
  assert.equal(readProjectNotes(text.slice(0, text.indexOf("[trees]"))), notes);
  assert.equal(readProjectNotes(project("")), "");
  assert.equal(readProjectNotes(""), "");
  assert.equal(readProjectNotes("not = [a toml"), "");
});

test("notes with ''' in them, and notes cut short, are read too", () => {
  const notes = "uses ''' quotes and a \\ backslash";
  assert.equal(readProjectNotes(project(notes)), notes);
  assert.equal(readProjectNotes("notes = '''\nfirst line of a very long note\nsecond li"), "first line of a very long note\nsecond li");
});

test("the example project's notes are found", () => {
  const text = readFileSync(new URL("../examples/showcase/showcase.toml", import.meta.url), "utf8");
  assert.equal(readProjectNotes(text), readProjectToml(text).notes);
  assert.match(readProjectNotes(text), /GTDB/);
});

test("each file of Recent and the collections is searched once", () => {
  const now = "2026-12-01T00:00:00Z";
  let library = addCollection(emptyLibrary(), "Thesis", { id: "c1", now });
  library = addFilesToCollection(library, "c1", [{ path: "D:/t/Plants.toml" }, { path: "D:/t/fungi.nwk" }], now);
  const recent = [{ path: "d:/T/plants.toml", name: "plants.toml", openedAt: "2026-12-10T00:00:00Z" }];
  const files = libraryFiles(recent, library);
  assert.deepEqual(files.map((file) => file.path), ["d:/T/plants.toml", "D:/t/fungi.nwk"]);
});

test("a file is found when every word is in its name or its notes; names first", () => {
  const files = [
    { path: "D:/t/a.toml", name: "a.toml" },
    { path: "D:/t/cyano.nwk", name: "cyano.nwk" },
    { path: "D:/t/b.toml", name: "b.toml" }
  ];
  const notes = new Map([["d:/t/a.toml", "Cyanobacteria from the Baltic Sea, sampled in 2024."], ["d:/t/b.toml", "Fungi"]]);
  assert.deepEqual(searchLibrary(files, "CYANO", { notes }).map((item) => [item.file.name, item.inName]), [["cyano.nwk", true], ["a.toml", false]]);
  assert.deepEqual(searchLibrary(files, "cyano baltic", { notes }).map((item) => item.file.name), ["a.toml"]);
  assert.deepEqual(searchLibrary(files, "a.toml baltic", { notes }).map((item) => item.file.name), ["a.toml"]);
  assert.match(searchLibrary(files, "baltic", { notes })[0].snippet, /Baltic Sea/);
  assert.deepEqual(searchLibrary(files, "  ", { notes }), []);
  assert.deepEqual(searchLibrary(files, "showcase", { label: (file) => `GTDB ${file.name}` }), []);
  assert.deepEqual(searchLibrary(files, "gtdb", { label: (file) => `GTDB ${file.name}` }).length, 3);
});

test("a snippet shows the words around the first match on one line", () => {
  const notes = `${"word ".repeat(30)}target here\nand ${"more ".repeat(40)}`;
  const snippet = notesSnippet(notes, ["target"]);
  assert.match(snippet, /^….*target here and more.*…$/);
  assert.ok(!snippet.includes("\n"));
  assert.ok(snippet.length < 140);
  assert.equal(notesSnippet("short target", ["target"]), "short target");
});

test("matches are cut out for highlighting", () => {
  assert.deepEqual(highlightParts("GTDB bac tree", ["bac", "gtdb"]), [
    { text: "GTDB", match: true }, { text: " ", match: false }, { text: "bac", match: true }, { text: " tree", match: false }
  ]);
  assert.deepEqual(highlightParts("plain", []), [{ text: "plain", match: false }]);
  assert.deepEqual(searchTerms(" Fungi  ITS "), ["fungi", "its"]);
  assert.equal(isProjectPath("D:/t/x.TOML"), true);
  assert.equal(isProjectPath("example:showcase"), false);
});
