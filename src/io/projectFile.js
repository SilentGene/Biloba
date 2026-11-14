// Biloba project files (see docs/formats/project.md).
//
// A project holds every tree of a file, each with its own collapses, rotations, ranges, styles and
// clade names, plus what the trees share: view settings, datasets, legends and notes. Nodes are
// named by tips (io/nodeRefs.js), so a project still fits its trees however they are numbered.

import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import { normalizeCladeAnnotations } from "../cladeAnnotations.js";
import { contentWithoutByteOrderMark } from "../datasets/table.js";
import { datasetEditableText, datasetRowsForEditor } from "../datasets/editing.js";
import { datasetRootByType } from "../datasets/parse.js";
import { splitDatasetDocuments } from "../datasets/toml.js";
import { isStyleRulesDataset } from "../datasets/labelRules.js";
import { isManualLeafLabelDataset, leafLabelStylesFromRows } from "../datasets/manual.js";
import { defaultSettings, mergeSettings } from "../model/settings.js";
import { normalizeLegends } from "../model/legends.js";
import { normalizeBranchStyles, normalizeColoredRanges, normalizeLabelStyles, normalizeNodeStyles } from "../model/styles.js";
import { cachedNewickTree, checkedNewick } from "./newick.js";
import { createNodeRefs } from "./nodeRefs.js";
import {
  datasetFromProjectContent,
  datasetStyleEntriesForProject,
  decodeBase64,
  encodeBase64,
  matchedDatasetRowsForProject,
  projectViewSettingFields,
  restoreDatasetStyleEntries,
  viewSettingsFromValues
} from "./project.js";
import { ensureNewickTerminator, quoteNexusName } from "./treeWriters.js";

/**
 * @typedef {object} ProjectTree
 * @property {string} name
 * @property {string} source
 * @property {boolean} rooted
 * @property {string} newick
 * @property {Set<string>} collapsedNodeIds
 * @property {Set<string>} rotatedNodeIds
 * @property {any[]} coloredRanges
 * @property {any[]} branchStyles
 * @property {any[]} labelStyles
 * @property {any[]} nodeStyles
 * @property {any[]} cladeAnnotations
 */

/**
 * @typedef {object} Project
 * @property {ProjectTree[]} trees
 * @property {number} activeTree Index of the tree shown when the project opens.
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

// One TOML value written inline: tables as { k = v }, lists as [ a, b ]. Project files use no
// [[array of tables]] sections, so lists of tables are written as lists of inline tables.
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

// Leave out empty lists so files only show what was set.
function withoutEmptyLists(table) {
  return Object.fromEntries(Object.entries(table).filter(([, value]) => !(Array.isArray(value) && !value.length)));
}

function treeTable(tree, datasets) {
  const refs = createNodeRefs(cachedNewickTree(tree.newick));
  const ref = (nodeId) => refs.toRef(nodeId);
  const manualIds = new Set(datasets.filter(isManualLeafLabelDataset).map((dataset) => dataset.id));
  const withNode = (items) => items.map(({ nodeId, ...rest }) => ({ node: ref(nodeId), ...toFileValue(rest) }));
  return withoutEmptyLists({
    source: tree.source || "",
    rooted: tree.rooted === true,
    collapsed: [...(tree.collapsedNodeIds || [])].map(String).sort().map(ref),
    rotated: [...(tree.rotatedNodeIds || [])].map(String).sort().map(ref),
    colored_ranges: datasetStyleEntriesForProject(normalizeColoredRanges(tree.coloredRanges || []), datasets)
      .map(({ nodeIds, ...rest }) => ({ ...toFileValue(rest), nodes: nodeIds.map(ref) })),
    branch_styles: withNode(normalizeBranchStyles(tree.branchStyles || [])),
    // The Manual leaf labels dataset's styles are not saved: opening the project matches its rows again.
    label_styles: withNode(datasetStyleEntriesForProject(
      normalizeLabelStyles(tree.labelStyles || []).filter((style) => !manualIds.has(style.sourceDatasetId)),
      datasets
    )),
    node_styles: withNode(datasetStyleEntriesForProject(normalizeNodeStyles(tree.nodeStyles || []), datasets)),
    clade_names: normalizeCladeAnnotations(tree.cladeAnnotations || [])
      .filter((item) => item.nodeId)
      .map(({ nodeId, cladeKey, ...rest }) => ({ node: ref(nodeId), ...toFileValue(rest) }))
  });
}

// The dataset's rows that match any of the trees, with nodes named by tips where they came from
// styles of the shown tree. Style rules are all kept: a rule matching nothing now may match a tree
// opened later.
function datasetSource(dataset, project) {
  const active = project.trees[project.activeTree] || project.trees[0];
  const effects = active || {};
  const rows = datasetRowsForEditor(dataset, effects);
  const matched = new Set(isStyleRulesDataset(dataset) ? rows : []);
  project.trees.forEach((tree) => {
    matchedDatasetRowsForProject(dataset, cachedNewickTree(tree.newick), tree).forEach((row) => matched.add(row));
  });
  const activeRefs = active ? createNodeRefs(cachedNewickTree(active.newick)) : null;
  const keptRows = rows
    .filter((row) => matched.has(row))
    .map((row) => (activeRefs && row.id ? { ...row, id: activeRefs.toDatasetToken(row.id) } : row));
  return datasetEditableText(dataset, effects, keptRows).trim();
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
    ...viewSections(project.settings),
    // The Newick text is written as a literal string, so it has no \ escapes.
    tomlSection("trees", project.trees.map((tree, index) => `${tomlKey(treeKeys[index])} = ${tomlLiteralString(tree.newick)}`)),
    ...project.trees.map((tree, index) => tomlSection(`annotations.${tomlKey(treeKeys[index])}`, tomlLines(treeTable(tree, datasets))))
  ];
  const legends = toFileValue(normalizeLegends(project.legends || []));
  uniqueKeys(legends.map((legend) => legend.title)).forEach((key, index) => {
    const { title, ...rest } = legends[index];
    sections.push(tomlSection(`legends.${tomlKey(key)}`, tomlLines(rest)));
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
    .map((tree) => `  TREE ${quoteNexusName(tree.name)} = ${ensureNewickTerminator(tree.newick)}`)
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
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ProjectError(`${where} must be a table`);
  return value;
}

function expectArray(value, where) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new ProjectError(`${where} must be a list`);
  return value;
}

function expectText(value, where, { required = false } = {}) {
  if (value === undefined && !required) return "";
  if (typeof value !== "string") throw new ProjectError(`${where} ${value === undefined ? "is missing" : "must be text"}`);
  return value;
}

// The stored styles with the Manual leaf labels dataset's styles matched to the tree from its rows.
function withManualLeafLabelStyles(styles, datasets, tree, settings) {
  const manual = datasets.filter(isManualLeafLabelDataset);
  if (!manual.length) return styles;
  const manualIds = new Set(manual.map((dataset) => dataset.id));
  const matchSettings = { labelColor: settings.labelColor, labelSize: settings.labelSize };
  return [
    ...styles.filter((style) => !manualIds.has(style.sourceDatasetId)),
    ...manual.flatMap((dataset) => leafLabelStylesFromRows(dataset.rows || [], dataset.id, tree, matchSettings)
      .map((style) => ({ ...style, id: crypto.randomUUID() })))
  ];
}

function readTree(name, rawNewick, rawAnnotations, index, datasets, settings, warnings) {
  const where = `Tree ${index + 1} (${name})`;
  const newick = checkedNewick(withoutFinalLineBreak(expectText(rawNewick, `${where}: the Newick text`, { required: true })), where);
  const table = expectTable(rawAnnotations, `[annotations.${tomlKey(name)}]`);
  const parsedTree = cachedNewickTree(newick);
  const refs = createNodeRefs(parsedTree);
  let lost = 0;
  const resolve = (ref) => {
    const id = refs.fromRef(ref);
    if (!id) lost += 1;
    return id;
  };
  const items = (key) => expectArray(table[key], `${where}: ${key}`).map((item, itemIndex) => (
    expectTable(item, `${where}: ${key} ${itemIndex + 1}`)
  ));
  const withNode = (key) => items(key)
    .map(({ node, ...rest }) => ({ ...fromFileValue(rest), nodeId: resolve(node) }))
    .filter((item) => item.nodeId);
  const tree = {
    name,
    source: expectText(table.source, `${where}: source`) || "project file",
    rooted: table.rooted === true,
    newick,
    collapsedNodeIds: new Set(expectArray(table.collapsed, `${where}: collapsed`).map(resolve).filter(Boolean)),
    rotatedNodeIds: new Set(expectArray(table.rotated, `${where}: rotated`).map(resolve).filter(Boolean)),
    coloredRanges: normalizeColoredRanges(restoreDatasetStyleEntries(items("colored_ranges").map(({ nodes, ...rest }) => ({
      ...fromFileValue(rest),
      nodeIds: expectArray(nodes, `${where}: colored range nodes`).map(resolve).filter(Boolean)
    })), datasets)),
    branchStyles: normalizeBranchStyles(withNode("branch_styles")),
    labelStyles: normalizeLabelStyles(withManualLeafLabelStyles(
      restoreDatasetStyleEntries(withNode("label_styles"), datasets), datasets, parsedTree, settings
    )),
    nodeStyles: normalizeNodeStyles(restoreDatasetStyleEntries(withNode("node_styles"), datasets)),
    cladeAnnotations: normalizeCladeAnnotations(withNode("clade_names"))
  };
  if (lost) warnings.push(`${where}: ${lost} saved ${lost === 1 ? "node" : "nodes"} no longer match the tree and were skipped`);
  return tree;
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
  if (!treeEntries.length) throw new ProjectError("the project has no [trees]");
  const annotations = expectTable(doc.annotations, "[annotations]");
  const trees = treeEntries.map(([name, newick], index) => (
    readTree(name, newick, annotations[name], index, datasets, settings, warnings)
  ));
  const legends = Object.entries(expectTable(doc.legends, "[legends]")).map(([title, raw]) => (
    { ...fromFileValue(expectTable(raw, `[legends.${tomlKey(title)}]`)), title }
  ));
  return {
    trees,
    activeTree: 0,
    settings,
    datasets,
    legends: normalizeLegends(legends),
    notes: withoutFinalLineBreak(expectText(doc.notes, "notes")),
    warnings
  };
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
    throw new Error(`This project file is not valid TOML: ${error.message}`);
  }
  try {
    return readProjectDocument(doc, source);
  } catch (error) {
    if (error instanceof ProjectError) throw new Error(`Biloba project: ${error.message}`);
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
  if (!data) throw new Error("Biloba block is missing project data");
  return readProjectToml(decodeBase64(data));
}
