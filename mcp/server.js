#!/usr/bin/env node
// Biloba's offline MCP server: lets an AI client (Claude Code, Claude Desktop, …) open, annotate
// and save trees with the same code the app uses (src/automation/), without the app running.
// It talks MCP over stdio; the editor state lives in memory for as long as the server runs.
//
//   npm run mcp
//
// Files are read and written on this computer: paths must be absolute, and only the file types
// the app itself writes can be written (as src-tauri/src/lib.rs allows).

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema
} from "@modelcontextprotocol/sdk/types.js";
import { viewSettingsSchema } from "../src/automation/commands.js";
import { createAutomationSession } from "../src/automation/session.js";
import { AutomationError } from "../src/automation/targets.js";
import { automationTools } from "../src/automation/tools.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageInfo = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));

// As TEXT_EXTENSIONS in src-tauri/src/lib.rs.
const writableExtensions = new Set([
  "nwk", "newick", "tree", "trees", "treefile", "tre", "txt", "nex", "nexus", "nxs", "xml", "phyloxml",
  "nexml", "json", "toml", "biloba", "svg", "csv", "tsv"
]);

function absolute(filePath) {
  const text = String(filePath || "");
  if (!path.isAbsolute(text)) throw new AutomationError(`The path must be absolute (got "${text}").`);
  return path.normalize(text);
}

const host = {
  async readText(filePath) {
    const target = absolute(filePath);
    try {
      return await fs.readFile(target, "utf8");
    } catch (error) {
      throw new AutomationError(`Could not read ${target}: ${error.message}`);
    }
  },
  async writeText(filePath, content) {
    const target = absolute(filePath);
    const extension = path.extname(target).slice(1).toLowerCase();
    if (!writableExtensions.has(extension)) throw new AutomationError(`Biloba does not write .${extension} files.`);
    try {
      await fs.writeFile(target, content, "utf8");
    } catch (error) {
      throw new AutomationError(`Could not write ${target}: ${error.message}`);
    }
    return target;
  }
};

const session = createAutomationSession({ host });

// Resources: the format guides and examples, so a client can read them when it needs them.
const exampleDir = path.join(root, "examples", "datasets");
const docResources = [
  { uri: "biloba://docs/dataset-format", name: "Dataset file format", file: path.join(root, "docs", "formats", "dataset.md"), mimeType: "text/markdown" },
  { uri: "biloba://docs/project-format", name: "Project file format", file: path.join(root, "docs", "formats", "project.md"), mimeType: "text/markdown" }
];

async function listResources() {
  const examples = (await fs.readdir(exampleDir).catch(() => [])).filter((name) => name.endsWith(".toml")).sort();
  return [
    ...docResources.map(({ uri, name, mimeType }) => ({ uri, name, mimeType })),
    { uri: "biloba://schema/view-settings", name: "View settings (keys, types, allowed values)", mimeType: "application/json" },
    ...examples.map((name) => ({ uri: `biloba://examples/datasets/${name}`, name: `Example dataset ${name}`, mimeType: "application/toml" }))
  ];
}

async function readResource(uri) {
  const doc = docResources.find((item) => item.uri === uri);
  if (doc) return { uri, mimeType: doc.mimeType, text: await fs.readFile(doc.file, "utf8") };
  if (uri === "biloba://schema/view-settings") return { uri, mimeType: "application/json", text: JSON.stringify(viewSettingsSchema(), null, 2) };
  const example = /^biloba:\/\/examples\/datasets\/([\w.-]+\.toml)$/.exec(uri);
  if (example) return { uri, mimeType: "application/toml", text: await fs.readFile(path.join(exampleDir, example[1]), "utf8") };
  throw new Error(`Unknown resource ${uri}`);
}

const server = new Server(
  { name: "biloba", version: packageInfo.version },
  {
    capabilities: { tools: {}, resources: {} },
    instructions: [
      "Biloba views and annotates phylogenetic trees. Call get_session first, then get_tree (format outline) to see the tree and the refs that name its nodes.",
      "Every edit applies to the active file and is one undo step; run_commands makes several edits one step. Nothing is written to disk until save.",
      "Styles, ranges and strips are datasets (TOML tables); read biloba://docs/dataset-format before writing dataset text.",
      "Save as project (.toml) to keep everything; open the saved project in the Biloba app to see it."
    ].join(" ")
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: automationTools }));

server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
  const { name, arguments: args = {} } = request.params;
  const progressToken = request.params._meta?.progressToken;
  let lastProgress = -1;
  const onProgress = progressToken === undefined ? undefined : (fraction) => {
    const progress = Math.round(fraction * 100);
    if (progress === lastProgress) return;
    lastProgress = progress;
    extra.sendNotification({ method: "notifications/progress", params: { progressToken, progress, total: 100 } }).catch(() => {});
  };
  try {
    const result = await session.run(name, args, { onProgress });
    return { content: [{ type: "text", text: JSON.stringify(result ?? {}, null, 2) }] };
  } catch (error) {
    const known = error instanceof AutomationError;
    if (!known) console.error(error);
    return { isError: true, content: [{ type: "text", text: known ? error.message : `Biloba error: ${error.message}` }] };
  }
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: await listResources() }));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => ({ contents: [await readResource(request.params.uri)] }));

await server.connect(new StdioServerTransport());
console.error(`Biloba MCP server ${packageInfo.version} ready (stdio)`);
