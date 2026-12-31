#!/usr/bin/env node
// Biloba on the command line: draws a tree without the app window, for scripts and servers.
//
//   node cli/biloba.js render tree.nwk --reroot midpoint --heatmap abundance.csv -o tree.pdf
//
// The options are turned into the automation commands (../src/automation/) the AI connection uses;
// the drawing comes from the app's own page (../mcp/renderer.js). Guide: docs/development/cli.md.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { defaultCanvas } from "../mcp/renderer.js";
import { createStandaloneSession } from "../mcp/standaloneSession.js";
import { editableTomlValue } from "../src/datasets/editing.js";
import { datasetRootByType, msaTomlRoot } from "../src/datasets/parse.js";
import { contentWithoutByteOrderMark } from "../src/datasets/table.js";
import { tomlTextBlock } from "../src/datasets/toml.js";
import { defaultSettings } from "../src/model/settings.js";
import { imageFormatOfPath } from "../src/render/imageExport.js";
import { rerootMethods } from "../src/rerooting.js";

const docs = "https://silentgene.github.io/Biloba/docs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const datasetTypes = Object.values(datasetRootByType);

const help = `Usage: biloba render <tree or project> [options] -o <file> [-o <file> ...]

Draws a tree file (Newick, Nexus, PhyloXML, NeXML) or a Biloba project (.toml).

  -o, --output FILE   What to write, by its extension: svg, png, jpg, pdf (the drawing),
                      toml (a project to open in the app), nwk or nex (the tree). Repeatable.
  --width PX          Width of png and jpg images, 200 to 4000 (default 3000)
  --canvas WxH        Size of the canvas the tree is fitted to, in pixels (default ${defaultCanvas.width}x${defaultCanvas.height}).
                      Larger if legends or notes cover the tree, smaller if they look too small

Edits, made in the order given, each repeatable:
  --reroot HOW        ${rerootMethods.map(({ id }) => id).join(", ")}, or a node: a tip name or "tip 1|tip 2"
  --clade NODE        Goes on with the clade of a node only: "tip 1|tip 2" or a clade name
  --set KEY=VALUE     A view setting, e.g. layout=radial, label_size=10, show_bootstrap=false
  --dataset FILE      A dataset file (.toml)
  --<type> FILE       A table (.csv, or separated by tabs or spaces) with an id column, as a dataset:
                      ${datasetTypes.join(", ")}
                      (${msaTomlRoot}: an aligned FASTA file)
  --steps FILE        Any other edits: a JSON list of { "command": ..., "args": { ... } }

  -h, --help          Show this help
  --version           Show the version

Guide: ${docs}/development/cli.html
`;

const many = { type: "string", multiple: true };
const options = {
  output: { ...many, short: "o" },
  width: { type: "string" },
  canvas: { type: "string" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean" },
  reroot: many,
  clade: many,
  set: many,
  dataset: many,
  steps: many,
  ...Object.fromEntries(datasetTypes.map((type) => [type, many]))
};

const treeFormats = { toml: "project", nwk: "newick", newick: "newick", tree: "newick", treefile: "newick", tre: "newick", nex: "nexus", nexus: "nexus", nxs: "nexus" };

const readText = async (file) => contentWithoutByteOrderMark(await fs.readFile(file, "utf8"));

/** A table (or alignment) file as the text of a dataset with the type's default settings. */
async function datasetText(type, file) {
  const { name, ext } = path.parse(file);
  const sep = /^\.csv$/i.test(ext) ? "," : /^\.(tsv|tab)$/i.test(ext) ? "\t" : "\\s";
  return [
    `[[dataset.${type}]]`,
    `name = ${editableTomlValue(name)}`,
    ...(type === msaTomlRoot ? [] : [`sep = ${editableTomlValue(sep)}`]),
    `data = ${tomlTextBlock(await readText(file))}`
  ].join("\n");
}

function settingValue(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** The commands ({ command, args }) of one option. */
async function editCommands(option, value) {
  if (option === "reroot") return [{ command: "reroot", args: rerootMethods.some(({ id }) => id === value) ? { method: value } : { at: value } }];
  if (option === "clade") return [{ command: "open_clade", args: { node: value } }];
  if (option === "dataset") return [{ command: "add_dataset", args: { path: value } }];
  if (datasetTypes.includes(option)) return [{ command: "add_dataset", args: { toml: await datasetText(option, value) } }];
  if (option === "set") {
    const [, name, text] = /^([^=]+)=(.*)$/s.exec(value) || [];
    if (!name) throw new Error(`--set needs KEY=VALUE, such as layout=radial (got "${value}").`);
    // Written as in a project file (label_size) or as the settings are named here (labelSize).
    const key = name.replace(/_([a-z0-9])/g, (_, letter) => letter.toUpperCase());
    if (!(key in defaultSettings)) throw new Error(`Unknown view setting "${name}". They are listed in ${docs}/formats/project.html.`);
    return [{ command: "set_view_settings", args: { settings: { [key]: settingValue(text) } } }];
  }
  const steps = JSON.parse(await readText(value));
  if (!Array.isArray(steps)) throw new Error(`${value} must hold a JSON list of { "command": ..., "args": { ... } }.`);
  return steps;
}

function canvasSize(text) {
  const [width, height] = (/^(\d+)x(\d+)$/i.exec(text) || []).slice(1).map(Number);
  if (![width, height].every((side) => side >= 200 && side <= 5000)) {
    throw new Error(`--canvas needs WIDTHxHEIGHT, each 200 to 5000 pixels, such as 1400x1000 (got "${text}").`);
  }
  return { width, height };
}

function outputCommand(file, width) {
  if (imageFormatOfPath(file)) return { command: "export_image", args: { path: file, width } };
  const as = treeFormats[path.extname(file).slice(1).toLowerCase()];
  if (!as) throw new Error(`Cannot tell what to write to "${file}": it must end in .svg, .png, .jpg, .pdf, .toml, .nwk or .nex.`);
  return { command: "save", args: { path: file, as } };
}

/** What the user should know about a command's result, although it worked. */
function warnings(result) {
  return [
    ...(result.warnings || []),
    ...(result.duplicate_tip_names || []).map(({ tree, tips }) => `${tree}: several tips are named ${tips.join(", ")}`),
    ...(result.added || []).filter((item) => item.unmatched_rows).map((item) =>
      `${item.name}: ${item.unmatched_rows} of ${item.rows} rows match no node (${(item.unmatched_ids || []).slice(0, 5).join(", ")}${item.unmatched_rows > 5 ? ", ..." : ""})`)
  ];
}

async function main() {
  const { values, positionals, tokens } = parseArgs({ options, allowPositionals: true, tokens: true });
  if (values.help) return console.log(help);
  if (values.version) return console.log(JSON.parse(await readText(path.join(root, "package.json"))).version);
  const [action, input, ...rest] = positionals;
  if (action !== "render" || !input || rest.length) throw new Error("Expected: biloba render <tree or project> [options] -o <file>. See biloba --help.");
  if (!values.output) throw new Error("Say what to write with -o, such as -o tree.pdf.");
  const outputs = values.output.map((file) => outputCommand(file, values.width));

  const canvas = values.canvas === undefined ? undefined : canvasSize(values.canvas);

  const { session, renderer } = createStandaloneSession({ root, toPath: (file) => path.resolve(file), canvas });
  const run = async ({ command, args }) => {
    const result = await session.run(command, args);
    for (const text of warnings(result)) console.error(`Warning: ${text}`);
    return result;
  };
  try {
    await run({ command: "open_file", args: { path: path.resolve(input) } });
    for (const token of tokens) {
      if (token.kind !== "option" || ["output", "width", "canvas"].includes(token.name)) continue;
      for (const step of await editCommands(token.name, token.value)) await run(step);
    }
    for (const output of outputs) {
      const { exported, saved } = await run(output);
      console.log(exported || saved);
    }
  } finally {
    await renderer.close();
  }
}

main().catch((error) => {
  console.error(`biloba: ${error.message}`);
  process.exitCode = 1;
});
