// The dataset types of a project, for the Library's dataset column (app/layout/LibraryView.jsx,
// ui/DatasetTypeSymbols.jsx). The desktop app scans local files (src-tauri library.rs
// dataset_types); the examples are scanned here, the same way.

// Every dataset type, in the order the column shows them, by what it does: "tree" styles the
// tree itself, "track" is drawn beside the tips, "time" is the time axis.
/** @type {Array<[string, string]>} */
export const datasetTypeKinds = [
  ["leaf_label", "tree"],
  ["node", "tree"],
  ["branch", "tree"],
  ["colored_range", "tree"],
  ["colored_strip", "track"],
  ["heatmap", "track"],
  ["bar", "track"],
  ["binary", "track"],
  ["gene_order", "track"],
  ["MSA", "track"],
  ["timescale", "time"]
];

const kindOfType = new Map(datasetTypeKinds);
const orderOfType = new Map(datasetTypeKinds.map(([type], index) => [type, index]));

const typeByLowerCase = new Map(datasetTypeKinds.map(([type]) => [type.toLowerCase(), type]));

/**
 * A type as `datasetTypeKinds` spells it, whatever its case (datasets in memory keep their types
 * in upper case, as `COLORED_RANGE`); a type Biloba does not know is returned as it is.
 * @param {string} type
 * @returns {string}
 */
export function canonicalDatasetType(type) {
  return typeByLowerCase.get(String(type || "").toLowerCase()) || type;
}

/**
 * What a dataset type does: "tree", "track", "time", or "other" for a type Biloba does not know.
 * @param {string} type
 * @returns {string}
 */
export function datasetTypeKind(type) {
  return kindOfType.get(canonicalDatasetType(type)) || "other";
}

/**
 * The type of each dataset of a project, from its `[[dataset.<type>]]` headers, in file order.
 * @param {string} text
 * @returns {string[]}
 */
export function projectDatasetTypes(text) {
  const types = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const match = /^\s*\[\[dataset\.(.*?)\]\]/.exec(line);
    if (match) types.push(match[1].trim().replace(/^["']|["']$/g, ""));
  }
  return types;
}

/**
 * Each type once with its count, in the column's order; types Biloba does not know go last.
 * @param {string[]} types
 * @returns {Array<{ type: string, count: number, kind: string }>}
 */
export function datasetTypeSummary(types) {
  const counts = new Map();
  for (const type of types || []) counts.set(type, (counts.get(type) || 0) + 1);
  return [...counts]
    .map(([type, count]) => ({ type, count, kind: datasetTypeKind(type) }))
    .sort((a, b) => (orderOfType.get(a.type) ?? 99) - (orderOfType.get(b.type) ?? 99));
}
