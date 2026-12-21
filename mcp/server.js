#!/usr/bin/env node
// Biloba's standalone MCP server: lets an AI client (Claude Code, Claude Desktop, …) open, annotate
// and save trees with the same code the app uses (src/automation/), without the app running.
// It talks MCP over stdio; the editor state lives in memory for as long as the server runs.
//
//   npm run mcp
//
// Files are read and written on this computer: paths must be absolute, and only the file types
// the app itself writes can be written (as src-tauri/src/lib.rs allows). screenshot and
// export_image have the app page draw the tree in a headless Edge or Chrome (./renderer.js).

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
import { datasetDocDir, datasetDocPages, timeTreesPage } from "../src/automation/datasetDocPages.js";
import { imageCommands } from "../src/automation/imageCommands.js";
import { toolError, toolResult } from "../src/automation/mcpProtocol.js";
import { createAutomationSession } from "../src/automation/session.js";
import { AutomationError } from "../src/automation/targets.js";
import { automationTools, imageTools } from "../src/automation/tools.js";
import { createRenderer, RendererError } from "./renderer.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageInfo = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));

// As TEXT_EXTENSIONS in src-tauri/src/lib.rs.
const writableExtensions = new Set([
  "nwk", "newick", "tree", "trees", "treefile", "tre", "txt", "nex", "nexus", "nxs", "xml", "phyloxml",
  "nexml", "json", "toml", "biloba", "svg", "csv", "tsv"
]);
// As BINARY_EXTENSIONS there.
const binaryExtensions = new Set(["png", "jpg", "jpeg", "pdf"]);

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

const renderer = createRenderer({ root });

async function renderImage(present, options) {
  try {
    return await renderer.image(present, options);
  } catch (error) {
    if (error instanceof RendererError) throw new AutomationError(error.message);
    throw error;
  }
}

// An export path must be absolute and end in an extension the app writes for that format.
function checkImageTarget(filePath, format) {
  const target = absolute(filePath);
  const extension = path.extname(target).slice(1).toLowerCase();
  const allowed = format === "svg" ? writableExtensions : binaryExtensions;
  if (!allowed.has(extension)) throw new AutomationError(`Biloba does not write ${format} images to .${extension} files.`);
  return target;
}

async function writeImage(filePath, image) {
  const target = checkImageTarget(filePath, image.format);
  if (image.encoding === "utf8") return host.writeText(target, image.data);
  try {
    await fs.writeFile(target, Buffer.from(image.data, "base64"));
  } catch (error) {
    throw new AutomationError(`Could not write ${target}: ${error.message}`);
  }
  return target;
}

const session = createAutomationSession({ host, extraCommands: imageCommands({ renderImage, writeImage, checkTarget: checkImageTarget }) });
const tools = [...automationTools, ...imageTools];

// Resources: the format guides and examples, so a client can read them when it needs them.
const exampleDir = path.join(root, "examples", "datasets");
const docResources = [
  { uri: "biloba://docs/dataset-format", name: "Dataset file format", files: datasetDocPages.map((name) => path.join(root, datasetDocDir, `${name}.md`)), mimeType: "text/markdown" },
  { uri: "biloba://docs/project-format", name: "Project file format", files: [path.join(root, "docs", "formats", "project.md")], mimeType: "text/markdown" },
  { uri: "biloba://docs/time-trees", name: "Time trees (node ages, node bars, time axis, geological time scale)", files: [path.join(root, datasetDocDir, `${timeTreesPage}.md`)], mimeType: "text/markdown" }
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
  if (doc) return { uri, mimeType: doc.mimeType, text: (await Promise.all(doc.files.map((file) => fs.readFile(file, "utf8")))).map((text) => text.trimEnd()).join("\n\n") + "\n" };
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
      "Biloba views and annotates phylogenetic trees. Call get_session first, then get_tree (format outline) to see the tree and the refs that name its nodes; screenshot shows the drawing.",
      "Every edit applies to the active file and is one undo step; run_commands makes several edits one step. Nothing is written to disk until save.",
      "Styles, ranges and strips are datasets (TOML tables); read biloba://docs/dataset-format before writing dataset text.",
      "Time trees (dated trees): get_session's time_tree tells whether the tree is shown as one; node ages, node bars, the time axis and grid are view settings (their meanings are in biloba://docs/project-format, where keys are written in snake_case), the geological time scale is add_geological_timescale; read biloba://docs/time-trees.",
      "Save as project (.toml) to keep everything; open the saved project in the Biloba app to see it."
    ].join(" ")
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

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
    return toolResult(await session.run(name, args, { onProgress }));
  } catch (error) {
    if (!(error instanceof AutomationError)) console.error(error);
    return toolError(error);
  }
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: await listResources() }));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => ({ contents: [await readResource(request.params.uri)] }));

// The drawing browser and Vite would keep the process alive: stop when the client goes.
let exiting = false;
function shutDown() {
  if (exiting) return;
  exiting = true;
  renderer.close().finally(() => process.exit(0));
}
server.onclose = shutDown;
process.stdin.on("end", shutDown);
process.on("exit", () => renderer.kill());
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, shutDown);
await server.connect(new StdioServerTransport());
console.error(`Biloba MCP server ${packageInfo.version} ready (stdio)`);
