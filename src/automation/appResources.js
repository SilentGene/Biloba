// The MCP resources of the app's live endpoint: the format guides, the view settings and the
// example datasets (the same as mcp/server.js offers). Loaded only when a client reads them.

import { viewSettingsSchema } from "./commands.js";
import { joinDatasetDocPages } from "./datasetDocPages.js";

const datasetPages = import.meta.glob("../../docs/formats/dataset/*.md", { query: "?raw", import: "default" });

/** The dataset documentation's pages as one text (the module's default, like a ?raw import). */
async function loadDatasetDocs() {
  const texts = {};
  for (const [file, load] of Object.entries(datasetPages)) texts[file.split("/").pop().replace(/\.md$/, "")] = await load();
  return { default: joinDatasetDocPages(texts) };
}

const docs = {
  "biloba://docs/dataset-format": { name: "Dataset file format", mimeType: "text/markdown", load: loadDatasetDocs },
  "biloba://docs/project-format": { name: "Project file format", mimeType: "text/markdown", load: () => import("../../docs/formats/project.md?raw") },
  "biloba://docs/time-trees": { name: "Time trees (node ages, node bars, time axis, geological time scale)", mimeType: "text/markdown", load: () => import("../../docs/formats/dataset/time-trees.md?raw") }
};

const examples = import.meta.glob("../../examples/datasets/*.toml", { query: "?raw", import: "default" });

const exampleUri = (path) => `biloba://examples/datasets/${path.split("/").pop()}`;

export async function listAppResources() {
  return [
    ...Object.entries(docs).map(([uri, { name, mimeType }]) => ({ uri, name, mimeType })),
    { uri: "biloba://schema/view-settings", name: "View settings (keys, types, allowed values)", mimeType: "application/json" },
    ...Object.keys(examples).sort().map((path) => ({ uri: exampleUri(path), name: `Example dataset ${path.split("/").pop()}`, mimeType: "application/toml" }))
  ];
}

export async function readAppResource(uri) {
  if (docs[uri]) return { uri, mimeType: docs[uri].mimeType, text: (await docs[uri].load()).default };
  if (uri === "biloba://schema/view-settings") return { uri, mimeType: "application/json", text: JSON.stringify(viewSettingsSchema(), null, 2) };
  const path = Object.keys(examples).find((item) => exampleUri(item) === uri);
  if (path) return { uri, mimeType: "application/toml", text: await examples[path]() };
  throw new Error(`Unknown resource ${uri}`);
}
