// Biloba project files (see docs/formats/project.md).
//
// A project holds every tree of a file (with its clade names as internal node names) and what the
// trees share: view settings, the collapsed and rotated nodes ([edits]), datasets (every style is
// one), legends and notes. Nodes are named by tips (io/nodeRefs.js), so the same [edits] fit every
// tree, however it is numbered.

import { stringify as stringifyToml } from "smol-toml";
import { parseToml } from "../utils/parseToml.js";
import { annotationsFromNewick, newickWithCladeNames } from "../cladeAnnotations.js";
import { contentWithoutByteOrderMark, datasetLines, splitDatasetRow } from "../datasets/table.js";
import { datasetEditableText, datasetRowsForEditor } from "../datasets/editing.js";
import { datasetRootByType } from "../datasets/parse.js";
import { splitDatasetDocuments, tomlTextBlock } from "../datasets/toml.js";
import { isStyleRulesDataset } from "../datasets/labelRules.js";
import { defaultSettings, mergeSettings } from "../model/settings.js";
import { normalizeLegends } from "../model/legends.js";
import { cachedNewickTree, checkedNewick, inferNewickRooted, withoutRootingComment, withRootingComment } from "./newick.js";
import { createNodeRefs } from "./nodeRefs.js";
import {
  datasetFromProjectContent,
  decodeBase64,
  encodeBase64,
  matchedDatasetRowsForProject,
  projectViewSettingFields,
  viewSettingsFromValues
} from "./project.js";
import { ensureNewickTerminator, quoteNexusName } from "./treeWriters.js";
import { t } from "../i18nCore.js";

/**
 * @typedef {object} ProjectTree
 * @property {string} name
 * @property {boolean} rooted
 * @property {string} newick
 * @property {any[]} [cladeAnnotations] Its clade names ({ nodeId, text }); by default those of the Newick text.
 */

/**
 * @typedef {object} Project
 * @property {ProjectTree[]} trees
 * @property {number} activeTree Index of the tree shown when the project opens.
 * @property {import("./nodeRefs.js").NodeRef[]} [collapsedNodes] Collapsed nodes, named by tips, of every tree.
 * @property {import("./nodeRefs.js").NodeRef[]} [rotatedNodes] Rotated nodes, named by tips, of every tree.
 * @property {Record<string, any>} settings
 * @property {any[]} datasets
 * @property {any[]} legends
 * @property {string} notes
 * @property {string[]} [warnings] Problems met while reading that did not stop it.
 */

// ---------------------------------------------------------------- shared helpers

const snakeCase = (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const camelCase = (key) => key.replace(/_([a-z0-9])/g, (_, letter) => letter.toUpperCase());

// Plain data with snake_case keys and without null/undefined values (TOML has no null).
function toFileValue(value) {
  if (Array.isArray(value)) return value.filter((item) => item !== null && item !== undefined).map(toFileValue);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined)
      .map(([key, item]) => [snakeCase(key), toFileValue(item)]));
  }
  return value;
}

function fromFileValue(value) {
  if (Array.isArray(value)) return value.map(fromFileValue);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [camelCase(key), fromFileValue(item)]));
  }
  return value;
}

// A multi-line TOML string that keeps the text readable.
function tomlMultiline(text) {
  const value = String(text).replace(/\r\n?/g, "\n");
  // eslint-disable-next-line no-control-regex
  const hasControl = /[\u0000-\u0008\u000b-\u001f\u007f]/.test(value);
  if (!value.includes("'''") && !hasControl) return `'''\n${value}\n'''`;
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"""/g, "\"\"\\\"")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
  return `"""\n${escaped}\n"""`;
}

// A string that is written as it is: 'single line' when it can be (Newick names often have ' in
// them, which then needs the multi-line form), else a multi-line literal.
function tomlLiteralString(text) {
  const value = String(text);
  // eslint-disable-next-line no-control-regex
  return /['\u0000-\u001f\u007f]/.test(value) ? tomlMultiline(value) : `'${value}'`;
}

// One TOML value written inline: tables as { k = v }, lists as [ a, b ]. Besides [[dataset.<type>]]
// and [[legends]], project files use no [[array of tables]] sections, so other lists of tables are
// written as lists of inline tables.
function tomlValue(value) {
  if (Array.isArray(value)) return value.length ? `[ ${value.map(tomlValue).join(", ")} ]` : "[]";
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const entries = Object.entries(value);
    return entries.length ? `{ ${entries.map(([key, item]) => `${tomlKey(key)} = ${tomlValue(item)}`).join(", ")} }` : "{}";
  }
  return stringifyToml({ v: value }).trim().slice("v = ".length);
}

const tomlKey = (key) => (/^[A-Za-z0-9_-]+$/.test(key) ? key : tomlValue(String(key)));

const isTableList = (value) => Array.isArray(value) && value.length > 0
  && value.every((item) => item && typeof item === "object" && !Array.isArray(item) && !(item instanceof Date));

// The key = value lines of a table; a list of tables gets one inline table per line.
function tomlLines(table) {
  return Object.entries(table).map(([key, value]) => (isTableList(value)
    ? `${tomlKey(key)} = [\n${value.map((item) => `  ${tomlValue(item)},`).join("\n")}\n]`
    : `${tomlKey(key)} = ${tomlValue(value)}`));
}

const tomlSection = (header, lines) => [`[${header}]`, ...lines].join("\n");

// Names used as table keys, made unique by adding " (2)", " (3)", ...
function uniqueKeys(names) {
  const used = new Set();
  return names.map((name) => {
    const base = String(name ?? "");
    let key = base;
    for (let count = 2; used.has(key); count += 1) key = `${base} (${count})`;
    used.add(key);
    return key;
  });
}

// ---------------------------------------------------------------- writing

// The [view] section, then [view.branch_label] with the label source (always written, even the
// default) and one [view.branch_label.rules.N] table per symbol rule, numbered from 1. Rule ids
// are not written; reading gives the rules new ones.
function viewSections(settings = {}) {
  const view = {};
  const hasRules = Boolean(settings.symbolRules?.length);
  projectViewSettingFields.forEach(([key, property]) => {
    if (hasRules && property === "nodeLabelSource") return;
    const value = settings[property];
    if (Object.is(value, defaultSettings[property]) || value === undefined) return;
    view[key] = value === null ? "" : value;
  });
  const sections = Object.keys(view).length ? [tomlSection("view", tomlLines(view))] : [];
  if (hasRules) {
    const source = settings.nodeLabelSource || defaultSettings.nodeLabelSource;
    sections.push(tomlSection("view.branch_label", [`source = ${tomlValue(source)}`]));
    toFileValue(settings.symbolRules).forEach(({ id, ...rule }, index) => {
      sections.push(tomlSection(`view.branch_label.rules.${index + 1}`, tomlLines(rule)));
    });
  }
  return sections;
}

// The Newick text of a tree as saved: its clade names as internal node names and support values
// beside them (io/newickText.js), so other programs read both. Node numbering does not change.
function savedNewick(tree) {
  return newickWithCladeNames(tree.newick, tree.cladeAnnotations);
}

// Leave out empty lists so files only show what was set.
function withoutEmptyLists(table) {
  return Object.fromEntries(Object.entries(table).filter(([, value]) => !(Array.isArray(value) && !value.length)));
}

// What a reference names in each tree (null where nothing).
function treeRefResolvers(project) {
  return project.trees.map((tree) => createNodeRefs(cachedNewickTree(tree.newick)));
}

// [edits]: the collapsed and rotated nodes, named by tips, for every tree of the file. References
// that name nothing in any tree are left out.
function editsTable(project) {
  const resolvers = treeRefResolvers(project);
  const named = (refs) => (refs || []).filter((ref) => resolvers.some((refs) => refs.fromRefExact(ref)));
  return withoutEmptyLists({
    collapsed: named(project.collapsedNodes),
    rotated: named(project.rotatedNodes)
  });
}

// The dataset's rows that match any of the trees, with nodes named by tips where they came from
// styles of the shown tree. Style rules are all kept: a rule matching nothing now may match a tree
// opened later.
function datasetSource(dataset, project) {
  const active = project.trees[project.activeTree] || project.trees[0];
  const rows = datasetRowsForEditor(dataset);
  const matched = new Set(isStyleRulesDataset(dataset) ? rows : []);
  project.trees.forEach((tree) => {
    matchedDatasetRowsForProject(dataset, cachedNewickTree(tree.newick)).forEach((row) => matched.add(row));
  });
  const activeRefs = active ? createNodeRefs(cachedNewickTree(active.newick)) : null;
  const keptRows = rows
    .filter((row) => matched.has(row))
    .map((row) => (activeRefs && row.id ? { ...row, id: activeRefs.toDatasetToken(row.id) } : row));
  return datasetEditableText(dataset, keptRows).trim();
}

// The columns of a legend's data table and the entry fields they hold; label is required.
/** @type {[string, string][]} */
const legendEntryColumns = [
  ["label", "label"],
  ["shape", "shape"],
  ["fill_color", "fillColor"],
  ["stroke_color", "strokeColor"],
  ["stroke_width", "strokeWidth"]
];

// A legend's entries as a tab-separated table with a header row. Tabs and line breaks in labels
// become spaces.
function legendEntriesText(entries) {
  const cell = (value) => String(value ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return [
    legendEntryColumns.map(([column]) => column).join("\t"),
    ...entries.map((entry) => legendEntryColumns.map(([, field]) => cell(entry[field])).join("\t"))
  ].join("\n");
}

/**
 * @param {Project} project
 * @returns {string}
 */
export function projectToToml(project) {
  // Only Biloba's own dataset types can be saved in a project.
  const datasets = (project.datasets || []).filter((dataset) => datasetRootByType[dataset.type]);
  const treeKeys = uniqueKeys(project.trees.map((tree) => tree.name));
  const head = [
    "# Biloba project file",
    ...(project.notes ? [`notes = ${tomlMultiline(project.notes)}`] : [])
  ].join("\n");
  const sections = [
    // The Newick text is written as a literal string, so it has no \ escapes.
    tomlSection("trees", project.trees.map((tree, index) => `${tomlKey(treeKeys[index])} = ${tomlLiteralString(withRootingComment(savedNewick(tree), tree.rooted === true))}`)),
    ...viewSections(project.settings)
  ];
  const edits = tomlLines(editsTable(project));
  if (edits.length) sections.push(tomlSection("edits", edits));
  // One [[legends]] table per legend: its title as name, whether its title is drawn as show_name,
  // enabled = false for a hidden legend (like a dataset's), its settings, and its entries as a
  // tab-separated data = """ ... """ table like a dataset's. Legend and entry ids are not written;
  // reading gives them new ones.
  normalizeLegends(project.legends || []).forEach(({ id, title, showTitle, enabled, entries, ...rest }) => {
    const table = { name: title, show_name: showTitle, ...(enabled === false ? { enabled: false } : {}), ...toFileValue(rest) };
    sections.push([
      "[[legends]]",
      ...tomlLines(table),
      `sep = ${tomlValue("\t")}`,
      `data = ${tomlTextBlock(legendEntriesText(entries))}`
    ].join("\n"));
  });
  // Each dataset as its [[dataset.<type>]] table, in drawing order.
  datasets.forEach((dataset) => {
    const [header, ...rest] = datasetSource(dataset, project).split("\n");
    sections.push([header, ...(dataset.enabled === false ? ["enabled = false"] : []), ...rest].join("\n"));
  });
  return [head, ...sections].join("\n\n") + "\n";
}

/**
 * The same project as a Nexus file other programs can open: its trees in a TREES block and the
 * project itself in a BILOBA block.
 * @param {Project} project
 */
export function projectToNexus(project) {
  const trees = project.trees
    .map((tree) => `  TREE ${quoteNexusName(tree.name)} = ${ensureNewickTerminator(withRootingComment(savedNewick(tree), tree.rooted === true))}`)
    .join("\n");
  return `#NEXUS

BEGIN TREES;
${trees}
END;

BEGIN BILOBA;
  ENCODING BASE64TOML;
  DATA ${encodeBase64(projectToToml(project))};
END;
`;
}

// ---------------------------------------------------------------- reading

// The writer ends multi-line strings with a line break before the closing quotes.
const withoutFinalLineBreak = (text) => text.replace(/\n$/, "");

class ProjectError extends Error {}

function expectTable(value, where) {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ProjectError(t("{where} must be a table", { where }));
  return value;
}

function expectArray(value, where) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new ProjectError(t("{where} must be a list", { where }));
  return value;
}

function expectText(value, where, { required = false } = {}) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string") throw new ProjectError(value === undefined ? t("{where} is missing", { where }) : t("{where} must be text", { where }));
  return value;
}

// The entries of a legend's data table: a header row naming its columns (label required, in any
// order, any case), then one entry per non-empty line. Empty cells take the default.
function readLegendEntries(text, sep, where) {
  const lines = datasetLines(withoutFinalLineBreak(text)).filter((line) => line.trim());
  if (!lines.length) return [];
  const known = new Map(legendEntryColumns);
  const header = splitDatasetRow(lines[0], sep).map((cell) => cell.toLowerCase());
  const unknown = header.filter((column) => !known.has(column));
  if (unknown.length) {
    throw new ProjectError(t("{where}: unknown data column {unknown} (columns: {columns})", { where, unknown: unknown.map((column) => `"${column}"`).join(", "), columns: legendEntryColumns.map(([column]) => column).join(", ") }));
  }
  if (!header.includes("label")) throw new ProjectError(t("{where}: the data must start with a header row with a label column", { where }));
  return lines.slice(1).map((line) => {
    const cells = splitDatasetRow(line, sep);
    const entry = {};
    header.forEach((column, index) => {
      const value = cells[index] ?? "";
      if (value !== "") entry[known.get(column)] = column === "stroke_width" ? Number(value) : value;
    });
    return entry;
  });
}

function readTree(name, rawNewick, index) {
  const where = `Tree ${index + 1} (${name})`;
  const text = checkedNewick(withoutFinalLineBreak(expectText(rawNewick, `${where}: the Newick text`, { required: true })), where);
  // The tree keeps the text without its [&R] / [&U] mark; saving writes the mark again from rooted.
  const newick = withoutRootingComment(text);
  return {
    name,
    // [&R] / [&U] before the Newick text, else rooted when the root has two children.
    rooted: inferNewickRooted(text),
    newick,
    // Clade names are the names of the tree's internal nodes.
    cladeAnnotations: annotationsFromNewick(newick)
  };
}

// The node references of an [edits] list; those naming nothing in any tree are skipped with a warning.
function readEditRefs(table, key, trees, warnings) {
  const resolvers = treeRefResolvers({ trees });
  const refs = expectArray(table[key], `[edits] ${key}`).filter((ref) => (
    typeof ref === "string" || (Array.isArray(ref) && ref.length >= 1 && ref.length <= 2 && ref.every((part) => typeof part === "string"))
  ));
  const kept = refs.filter((ref) => resolvers.some((refs) => refs.fromRefExact(ref)));
  const lost = expectArray(table[key], "").length - kept.length;
  if (lost) warnings.push(lost === 1
    ? t("[edits] {key}: 1 node matches no tree and was skipped", { key })
    : t("[edits] {key}: {count} nodes match no tree and were skipped", { key, count: lost }));
  return kept;
}

function readProjectDocument(doc, source) {
  const warnings = [];
  const view = expectTable(doc.view, "[view]");
  // [view.branch_label]: the label source and the symbol rules in [view.branch_label.rules.N].
  const { branch_label: rawBranchLabel, ...viewValues } = view;
  const branchLabel = expectTable(rawBranchLabel, "[view.branch_label]");
  const labelSource = expectText(branchLabel.source, "[view.branch_label] source") || undefined;
  let symbolRules = null;
  if (branchLabel.rules !== undefined) {
    symbolRules = Object.entries(expectTable(branchLabel.rules, "[view.branch_label.rules]"))
      .map(([key, rule]) => fromFileValue(expectTable(rule, `[view.branch_label.rules.${tomlKey(key)}]`)))
      .map((rule, index) => ({ ...rule, id: `rule-${index + 1}` }));
  }
  const settings = mergeSettings({
    ...viewSettingsFromValues(viewValues),
    ...(labelSource ? { nodeLabelSource: labelSource } : {}),
    ...(symbolRules ? { symbolRules } : {})
  });
  // The [[dataset.<type>]] tables in file order (a TOML reader groups them by type).
  expectTable(doc.dataset, "[dataset]");
  const datasets = splitDatasetDocuments(source).map((part, index) => (
    datasetFromProjectContent(part.text, index, "\n".repeat(part.line) + part.text)
  ));
  const treeEntries = Object.entries(expectTable(doc.trees, "[trees]"));
  if (!treeEntries.length) throw new ProjectError(t("the project has no [trees]"));
  const trees = treeEntries.map(([name, newick], index) => readTree(name, newick, index));
  const edits = expectTable(doc.edits, "[edits]");
  const legends = expectArray(doc.legends, "[[legends]]").map((raw, index) => {
    const where = `[[legends]] ${index + 1}`;
    const { name, show_name: showName, sep, data, ...rest } = expectTable(raw, where);
    if (sep !== undefined && typeof sep !== "string") throw new ProjectError(t("{where} sep must be text, like \"\\t\", \",\" or '\\s'", { where: `${where}:` }));
    return {
      ...fromFileValue(rest),
      title: expectText(name, `${where}: name`),
      showTitle: showName !== false,
      entries: readLegendEntries(expectText(data, `${where}: data`), sep || "\\s", where)
    };
  });
  return {
    trees,
    activeTree: 0,
    collapsedNodes: readEditRefs(edits, "collapsed", trees, warnings),
    rotatedNodes: readEditRefs(edits, "rotated", trees, warnings),
    settings,
    datasets,
    legends: normalizeLegends(legends),
    notes: withoutFinalLineBreak(expectText(doc.notes, "notes")),
    warnings
  };
}

// The part of a project before its first table: the top-level keys, of which notes is the only
// one. A line that starts with "[" inside a multi-line string is text, not a table.
function topLevelText(text) {
  const lines = String(text).split(/\r?\n/);
  let open = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!open && /^\s*\[/.test(line)) return lines.slice(0, index).join("\n");
    for (const [delimiter] of line.matchAll(/'''|"""/g)) {
      if (!open) open = delimiter;
      else if (open === delimiter) open = null;
    }
  }
  return lines.join("\n");
}

/**
 * The notes of a project from the start of its file (the Library's search reads no more): "" for
 * a project without notes or text that is not one. Notes cut short by the read are kept as far as
 * they go.
 * @param {string} head
 * @returns {string}
 */
export function readProjectNotes(head) {
  if (!head) return "";
  const text = topLevelText(contentWithoutByteOrderMark(head));
  try {
    const notes = parseToml(text).notes;
    return typeof notes === "string" ? withoutFinalLineBreak(notes) : "";
  } catch {
    const cut = /^\s*notes\s*=\s*('''|""")\r?\n?([\s\S]*)$/m.exec(text);
    return cut ? cut[2].split(cut[1])[0] : "";
  }
}

/**
 * Read a Biloba project (.toml).
 * @param {string} content
 * @returns {Project}
 */
export function readProjectToml(content) {
  const source = contentWithoutByteOrderMark(content);
  let doc;
  try {
    doc = parseToml(source);
  } catch (error) {
    throw new Error(t("This project file is not valid TOML: {message}", { message: error.message }));
  }
  try {
    return readProjectDocument(doc, source);
  } catch (error) {
    if (error instanceof ProjectError) throw new Error(t("Biloba project: {message}", { message: error.message }));
    throw error;
  }
}

/**
 * Read a Nexus file with an embedded Biloba project.
 * @param {string} content
 * @returns {Project}
 */
export function readProjectNexus(content) {
  const block = contentWithoutByteOrderMark(content).match(/\bbegin\s+biloba\s*;([\s\S]*?)\bend\s*;/i)?.[1] || "";
  const data = block.match(/\bdata\s+([\s\S]*?)\s*;/i)?.[1];
  if (!data) throw new Error(t("Biloba block is missing project data"));
  return readProjectToml(decodeBase64(data));
}
