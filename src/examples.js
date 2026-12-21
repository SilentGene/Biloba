import { msg } from "./i18nCore.js";

// The examples that come with Biloba: the files of the Examples collection, which the Library
// starts with (useLibrary). The desktop app creates it only while there is no library.json yet, so
// it is an ordinary collection the user may rename or delete; the web version, which keeps no
// collections, always shows it. A collection names an example by the path "example:<id>". Each is
// loaded only when opened (a separate chunk of the build) and opened without a path, like an
// `?open=` link: it is not added to Recent, and Ctrl+S asks where to save a copy. leafCount (the
// tips of all its trees) is shown in the Library, which never sees an example opened by path;
// tests/library.test.js checks it against the file.
export const exampleCollectionId = "examples";
export const exampleCollectionName = msg("Examples");

const examplePathPrefix = "example:";

export const exampleFiles = [
  {
    id: "showcase",
    fileName: "showcase.toml",
    leafCount: 396,
    title: msg("GTDB bacterial tree"),
    description: msg("396 species from 42 phyla in a radial layout, with colored ranges, heatmaps, bars and legends"),
    load: () => import("../examples/showcase/showcase.toml?raw").then((module) => module.default)
  },
  {
    id: "hgca-msa",
    fileName: "HgcA_MSA.toml",
    leafCount: 50,
    title: msg("HgcA gene tree with alignment"),
    description: msg("HgcA sequences from sediment metagenomes in a rectangular layout, colored by phylum, beside the aligned core motif"),
    load: () => import("../examples/showcase/HgcA_MSA.toml?raw").then((module) => module.default)
  }
];

/** @param {string} path */
export function isExamplePath(path) {
  return typeof path === "string" && path.startsWith(examplePathPrefix);
}

/** The example a collection's path names, or null (also for an example Biloba no longer has). */
export function findExample(path) {
  if (!isExamplePath(path)) return null;
  const id = path.slice(examplePathPrefix.length);
  return exampleFiles.find((example) => example.id === id) || null;
}

/** The files of the Examples collection, as io/library.js keeps them. */
export function exampleLibraryFiles() {
  return exampleFiles.map((example) => ({ path: `${examplePathPrefix}${example.id}`, name: example.fileName }));
}
