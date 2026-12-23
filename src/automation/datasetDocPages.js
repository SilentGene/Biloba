// The pages of the dataset documentation (docs/formats/dataset/), in the order of its table of
// contents: the overview, then one page per dataset type (written by scripts/dataset-docs.js),
// then the hand-written Time trees page. The MCP resource biloba://docs/dataset-format joins the
// generated pages into one text; tests/datasetDocs.test.js checks the list matches the guide.

export const datasetDocDir = "docs/formats/dataset";

/** File name (without .md) of each dataset type's page. */
export const datasetTypePages = {
  leaf_label: "leaf-label", node: "node", branch: "branch", colored_range: "colored-range",
  colored_strip: "colored-strip", heatmap: "heatmap", bar: "bar", binary: "binary", gene_order: "gene-order", MSA: "msa",
  timescale: "timescale"
};

/** The generated pages, in order. */
export const datasetDocPages = ["index", ...Object.values(datasetTypePages)];

/** The hand-written Time trees page, listed in the dataset pages' table of contents last. */
export const timeTreesPage = "time-trees";

/** The generated pages as one Markdown text, for AI clients (page texts by name). */
export function joinDatasetDocPages(texts) {
  return datasetDocPages.map((name) => texts[name].trimEnd()).join("\n\n") + "\n";
}
