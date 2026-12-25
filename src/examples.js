import { msg } from "./i18nCore.js";

// The examples that come with Biloba: the files of the Examples collection, which the Library
// starts with (useLibrary). The desktop app creates it only while there is no library.json yet, so
// it is an ordinary collection the user may rename or delete; a version that adds examples puts
// them all back once (exampleUpdates.js); the web version, which keeps no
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
  },
  {
    id: "methanogen-mags",
    fileName: "methanogen_MAGs.toml",
    leafCount: 50,
    title: msg("Methanogen genomes and their metabolic potential"),
    description: msg("Methanogen MAGs in a rectangular layout, colored by clade, beside the marker genes of each methanogenesis pathway"),
    load: () => import("../examples/showcase/methanogen_MAGs.toml?raw").then((module) => module.default)
  },
  {
    id: "bacteria-timetree",
    fileName: "bacteria_timetree.toml",
    leafCount: 83,
    title: msg("Dated tree of Bacteria on the geological time scale"),
    description: msg("Bacteria, mitochondria and plastids in a rectangular time tree, with node age intervals, branches colored by lifestyle, and the Great Oxidation Event"),
    load: () => import("../examples/showcase/bacteria_timetree.toml?raw").then((module) => module.default)
  },
  {
    id: "nif-gene-clusters",
    fileName: "nif_gene_clusters.toml",
    leafCount: 50,
    title: msg("Nitrogen fixation gene clusters across Bacteria"),
    description: msg("Bacterial genomes in a rectangular layout, with their gene clusters lined up by nifH, beside taxonomy, genome completeness and GC content"),
    load: () => import("../examples/showcase/nif_gene_clusters.toml?raw").then((module) => module.default)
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
