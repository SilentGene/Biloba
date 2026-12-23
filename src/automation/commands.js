// The automation command layer: every operation an AI client (the MCP server, mcp/server.js) can
// run on the editor state, without the DOM. A command reads the editor snapshot and returns
// { result } and, when it changes something, an `update` ((present) => present, as the app's
// updateEditor takes) with `mode` "set" (an edit: one undo step) or "navigate" (opening files,
// switching trees: no undo step). File access goes through ctx.host, so the same commands run in
// Node (standalone server) and in the app.
//
// Arguments use snake_case, as the MCP tools (src/automation/tools.js) do.

import { parse as parseToml } from "smol-toml";
import { annotationsFromNewick, newickWithCladeNames, normalizeCladeAnnotations } from "../cladeAnnotations.js";
import { datasetEditableText, datasetWithEditedText, editableTomlValue } from "../datasets/editing.js";
import { datasetEffects } from "../datasets/effects.js";
import { datasetsWithStyleRules, isLabelRulesDataset, isSymbolRulesDataset, rulesFromRows, rulesToRows } from "../datasets/labelRules.js";
import {
  appendManualColoredRangeDataset,
  appendManualColoredStripDataset,
  cladeRowTargetId,
  coloredRangeFromDraft,
  isManualColoredRangeDataset,
  isManualColoredStripDataset,
  isManualLeafLabelDataset,
  isManualNodeSymbolDataset,
  isManualBranchStyleDataset,
  leafLabelTextRow,
  leafRowTargetId,
  manualLeafLabelRowForTip,
  withManualLeafLabelEdits,
  withManualStyleRow
} from "../datasets/manual.js";
import { labelPatternOperators, parseLabelPattern, resolveDatasetLabelPattern } from "../datasets/matching.js";
import { summarizeDatasetMatches } from "../datasets/matchSummary.js";
import { datasetFileParts, datasetRootByType, datasetTypeColor, describeDataset, isBilobaDataset } from "../datasets/parse.js";
import { tomlTextBlock } from "../datasets/toml.js";
import { contentWithoutByteOrderMark } from "../datasets/table.js";
import { inferImportFormat } from "../io/formats.js";
import { cachedNewickTree, checkedNewick, convertTreeFileToTabs, duplicateTipNames, inferNewickRooted, pruneNewickAtNodeId, rerootNewickAtNodeId, withoutRootingComment } from "../io/newick.js";
import { projectToNexus, projectToToml, readProjectNexus, readProjectToml } from "../io/projectFile.js";
import { treeWithSaveableEdits, writeMultiTreeNexus, writeNewickWithRooting } from "../io/treeWriters.js";
import { createManualLegend, inferLegendFromDataset, legendShapeOptions, nextLegendPosition, normalizeLegend, normalizeLegends } from "../model/legends.js";
import { buildReplacePattern, matchingReplaceTargets, replaceLabelText } from "../model/labelReplace.js";
import { defaultSettings, fontOptions, labelSourceOptions, layoutOptions, mergeSettings, nodeLabelStyleOptions, symbolShapeOptions } from "../model/settings.js";
import {
  formatTimeValue,
  intervalMismatch,
  intervalsMismatched,
  isTimeTree,
  nodeAgeIntervals,
  resolvedIntervalKey,
  shownAgeRange,
  timeScale,
  timeTreeInfo
} from "../model/timeTree.js";
import { collectLeaves, collectTipSearchOptions, countLeaves } from "../model/tree.js";
import { icsChartCredit, icsRanks } from "../datasets/icsChart.js";
import { icsTimescaleText, icsUnitPattern } from "../datasets/icsTimescale.js";
import { pruneNewickWithTreemmer } from "../pruning.js";
import { rerootMethods, rerootNewickByMethod } from "../rerooting.js";
import { nodeIdsFromRefs, refsWithIdChanges } from "../state/nodeSets.js";
import { editorTabsFromProject, projectFromEditor } from "../state/projectEditor.js";
import { styleDraftUpdate } from "../state/styleDraftUpdates.js";
import { openedTreeSettings } from "../state/openedTreeSettings.js";
import { planTreeRebuild } from "../state/treeRebuild.js";
import { colorToHex } from "../utils/color.js";
import {
  activeFileTabs,
  activeTab,
  describeNode,
  fail,
  findDataset,
  findLegend,
  findTab,
  requireActiveTab,
  resolveMany,
  resolveOne,
  treeContext
} from "./targets.js";

// ---------------------------------------------------------------------------------------------
// Small helpers

const hexColor = /^#[\da-f]{6}$/i;

// Color names a client may write instead of "#rrggbb".
const namedColors = {
  black: "#000000", white: "#ffffff", red: "#d62728", green: "#2ca02c", blue: "#1f77b4", orange: "#ff7f0e",
  purple: "#9467bd", brown: "#8c564b", pink: "#e377c2", gray: "#7f7f7f", grey: "#7f7f7f", olive: "#bcbd22",
  cyan: "#17becf", yellow: "#ffd700", magenta: "#ff00ff", navy: "#000080", teal: "#008080", maroon: "#800000"
};

function color(value, what) {
  if (value === undefined) return undefined;
  const hex = colorToHex(namedColors[String(value).trim().toLowerCase()] ?? value, "");
  if (!hexColor.test(hex)) fail(`${what} must be a color such as "#d62728" (got ${JSON.stringify(value)}).`);
  return hex;
}

function number(value, what, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) fail(`${what} must be a number${min > -Infinity ? ` from ${min}` : ""}${max < Infinity ? ` to ${max}` : ""} (got ${JSON.stringify(value)}).`);
  return parsed;
}

function oneOf(value, allowed, what) {
  if (value === undefined) return undefined;
  if (!allowed.includes(value)) fail(`${what} must be one of ${allowed.map((item) => JSON.stringify(item)).join(", ")} (got ${JSON.stringify(value)}).`);
  return value;
}

const camel = (key) => key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

function setEdit(update, result) {
  return { mode: "set", update, result };
}

function navigate(update, result) {
  return { mode: "navigate", update, result };
}

function withDatasets(update) {
  return (present) => ({ ...present, datasets: update(present.datasets) });
}

/** The parsed tree shown for the active tab (null when none). */
function activeTree(present) {
  const tab = activeTab(present);
  return tab ? cachedNewickTree(tab.newick) : null;
}

function datasetSummary(dataset, tree) {
  const match = summarizeDatasetMatches(dataset, tree);
  return {
    id: dataset.id,
    name: dataset.name,
    type: datasetRootByType[dataset.type] || dataset.type,
    shown: dataset.enabled !== false,
    rows: dataset.rows?.length ?? dataset.items ?? 0,
    unmatched_rows: match.unmatched
  };
}

/**
 * A tree as a time tree under the active file's settings, as the app works it out
 * (app/hooks/useTreeData.js): null when it is not shown as one.
 */
function timeTreeState(tree, settings = {}) {
  const info = timeTreeInfo(tree);
  if (!isTimeTree(info, settings.branchLengthsAreTime)) return null;
  const scale = timeScale(info, settings);
  const intervalKey = resolvedIntervalKey(info, settings.nodeBarSource);
  return { info, scale, intervalKey, intervals: nodeAgeIntervals(tree, intervalKey), decimals: settings.nodeLabelDecimals ?? null };
}

const timeValue = (time, age) => Number(formatTimeValue(time.scale.value(age), time.decimals));

/** What a client needs to know to work with time tree settings: get_session's and get_tree's time_tree. */
function timeTreeSummary(tree, settings = {}) {
  const info = timeTreeInfo(tree);
  const time = timeTreeState(tree, settings);
  const summary = {
    shown_as_time_tree: Boolean(time),
    recognised_by: info.reason || "none",
    branch_lengths_are_time: settings.branchLengthsAreTime || "auto",
    interval_attributes: info.intervalSources.map((source) => ({ key: source.key, nodes: source.count, looks_like_ages: source.age }))
  };
  if (!time) return summary;
  const unit = String(settings.timeUnit || "").trim();
  const range = shownAgeRange(time.info, time.scale, time.intervals);
  return {
    ...summary,
    root_age: timeValue(time, info.height),
    unit,
    shown_age_range: [range.low, range.high].map((value) => Number(formatTimeValue(value, time.decimals))).sort((a, b) => a - b),
    node_bar_interval: time.intervalKey,
    intervals_match_ages: time.intervalKey ? !intervalsMismatched(intervalMismatch(tree, time.intervalKey)) : null,
    geological_time_scale: settings.timeDirection === "date"
      ? "not available: ages are shown as dates (timeDirection \"date\")"
      : icsUnitPattern.test(unit) ? "available (add_geological_timescale)" : "set timeUnit to \"Ma\" first (ages must be in millions of years)"
  };
}

/** A node's age (and age interval) in displayed units, for describeNode. */
function nodeTime(time, node) {
  if (!time) return {};
  const age = time.info.ages.get(node.id);
  const interval = time.intervals.get(node.id);
  return {
    ...(Number.isFinite(age) ? { age: timeValue(time, age) } : {}),
    ...(interval ? { age_interval: interval.map((value) => timeValue(time, value)).sort((a, b) => a - b) } : {})
  };
}

/** treeContext with the node ages of a time tree (describeNode reports them). */
function timedTreeContext(present, tab) {
  const context = treeContext(tab);
  const time = timeTreeState(context.tree, present.settings);
  return time ? { ...context, nodeTime: (node) => nodeTime(time, node) } : context;
}

// ---------------------------------------------------------------------------------------------
// Reading

function getSession(present, args, ctx) {
  const files = [];
  for (const tab of present.treeTabs) {
    const fileId = tab.fileId || tab.id;
    let file = files.find((item) => item.file_id === fileId);
    if (!file) {
      file = { file_id: fileId, name: tab.fileName || tab.name, path: tab.filePath || null, format: tab.fileFormat || null, trees: [] };
      files.push(file);
    }
    let tips = null;
    try {
      tips = countLeaves(cachedNewickTree(tab.newick));
    } catch {}
    file.trees.push({ id: tab.id, name: tab.name, tips, rooted: tab.rooted === true, unsaved: tab.isDirty === true, active: tab.id === present.activeTreeId });
  }
  const tree = activeTree(present);
  const changedSettings = Object.fromEntries(Object.entries(present.settings || {}).filter(([key, value]) => (
    key in defaultSettings && JSON.stringify(value) !== JSON.stringify(defaultSettings[key])
  )));
  return {
    result: {
      files,
      active_tree: present.activeTreeId,
      datasets: tree || present.datasets.length ? present.datasets.map((dataset) => datasetSummary(dataset, tree)) : [],
      legends: (present.legends || []).map((legend) => ({ id: legend.id, title: legend.title, entries: legend.entries?.length || 0 })),
      collapsed_nodes: present.collapsedNodes?.length || 0,
      rotated_nodes: present.rotatedNodes?.length || 0,
      ...(tree ? { time_tree: timeTreeSummary(tree, present.settings) } : {}),
      view_settings_changed: changedSettings,
      notes: present.notes || "",
      undo: ctx.history ? { can_undo: ctx.history.past.length > 0, can_redo: ctx.history.future.length > 0 } : undefined
    }
  };
}

function outlineLines(context, root, { maxDepth, collapsed, rotated }) {
  const lines = [];
  const stack = [{ node: root, depth: 0 }];
  while (stack.length) {
    const { node, depth } = stack.pop();
    const info = describeNode(context, node);
    const marks = [];
    if (collapsed.has(node.id)) marks.push("collapsed");
    if (rotated.has(node.id)) marks.push("rotated");
    const text = node.children.length
      ? `${info.clade_name ? `"${info.clade_name}" ` : ""}(${info.tips} tips) ref=${info.ref}${info.support !== undefined ? ` support=${info.support}` : ""}${info.age !== undefined ? ` age=${info.age}` : ""}${info.age_interval ? ` age_interval=${info.age_interval.join("-")}` : ""}`
      : `${info.name || info.id}`;
    lines.push(`${"  ".repeat(depth)}${text}${info.length !== undefined ? ` :${info.length}` : ""}${marks.length ? ` [${marks.join(", ")}]` : ""}`);
    if (node.children.length && depth + 1 > maxDepth) {
      lines.push(`${"  ".repeat(depth + 1)}… (${node.children.length} children below max_depth)`);
      continue;
    }
    for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push({ node: node.children[index], depth: depth + 1 });
  }
  return lines;
}

function page(items, offset = 0, limit = 200) {
  const start = Math.max(0, Number(offset) || 0);
  const size = Math.max(1, Math.min(5000, Number(limit) || 200));
  const slice = items.slice(start, start + size);
  return { items: slice, offset: start, total: items.length, ...(start + slice.length < items.length ? { next_offset: start + slice.length } : {}) };
}

function getTree(present, args) {
  const tab = findTab(present, args.tree);
  const context = timedTreeContext(present, tab);
  const root = args.node !== undefined ? resolveOne(context, args.node) : context.tree;
  const format = args.format || "summary";
  if (format === "summary") {
    let internal = 0;
    let maxDepth = 0;
    let withSupport = 0;
    let withLengths = 0;
    const stack = [{ node: root, depth: 0 }];
    while (stack.length) {
      const { node, depth } = stack.pop();
      maxDepth = Math.max(maxDepth, depth);
      if (node.length) withLengths += 1;
      if (node.children.length) {
        internal += 1;
        if (node.support !== undefined && node.support !== "") withSupport += 1;
        node.children.forEach((child) => stack.push({ node: child, depth: depth + 1 }));
      }
    }
    return {
      result: {
        tree: { id: tab.id, name: tab.name },
        node: root === context.tree ? "root" : describeNode(context, root),
        tips: countLeaves(root),
        internal_nodes: internal,
        rooted: tab.rooted === true,
        max_depth: maxDepth,
        branch_lengths: withLengths > 0,
        internal_nodes_with_support: withSupport,
        time_tree: timeTreeSummary(context.tree, present.settings),
        clade_names: [...context.cladeNameById.values()].slice(0, 50),
        example_tips: collectLeaves(root).slice(0, 10).map((leaf) => leaf.name)
      }
    };
  }
  if (format === "tips") {
    return { result: { tree: tab.name, ...page(collectLeaves(root).map((leaf) => leaf.name || leaf.id), args.offset, args.limit) } };
  }
  if (format === "outline") {
    const tree = context.tree;
    const lines = outlineLines(context, root, {
      maxDepth: args.max_depth === undefined ? Infinity : Math.max(0, Number(args.max_depth)),
      collapsed: nodeIdsFromRefs(tree, present.collapsedNodes),
      rotated: nodeIdsFromRefs(tree, present.rotatedNodes)
    });
    const result = page(lines, args.offset, args.limit);
    return { result: { tree: tab.name, ...result, items: undefined, outline: result.items.join("\n") } };
  }
  if (format === "newick") {
    const text = newickWithCladeNames(tab.newick, tab.cladeAnnotations);
    const limit = Math.max(1000, Number(args.limit) || 100000);
    const start = Math.max(0, Number(args.offset) || 0);
    const chunk = text.slice(start, start + limit);
    return { result: { tree: tab.name, newick: chunk, offset: start, total_chars: text.length, ...(start + chunk.length < text.length ? { next_offset: start + chunk.length } : {}) } };
  }
  return fail(`format must be "summary", "outline", "tips" or "newick".`);
}

function findNodes(present, args) {
  const tab = findTab(present, args.tree);
  const context = timedTreeContext(present, tab);
  const kind = oneOf(args.kind ?? "any", ["tip", "internal", "any"], "kind");
  const min = number(args.support_min, "support_min");
  const max = number(args.support_max, "support_max");
  const query = args.query === undefined || args.query === "" ? null : String(args.query);
  const pattern = query ? parseLabelPattern(query) : null;
  if (pattern?.error) fail(pattern.error);
  const textMatches = (value) => {
    if (!query) return true;
    if (!value) return false;
    return pattern ? pattern.test(value) : value.toLowerCase().includes(query.toLowerCase());
  };
  const found = [];
  const stack = [context.tree];
  while (stack.length) {
    const node = stack.pop();
    const isTip = !node.children.length;
    for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push(node.children[index]);
    if ((kind === "tip" && !isTip) || (kind === "internal" && isTip)) continue;
    if (min !== undefined || max !== undefined) {
      const support = Number(node.support);
      if (isTip || !Number.isFinite(support) || (min !== undefined && support < min) || (max !== undefined && support > max)) continue;
    }
    const name = isTip ? node.name : context.cladeNameById.get(node.id) || "";
    if (!textMatches(name)) continue;
    found.push(node);
  }
  const limit = Math.max(1, Math.min(1000, Number(args.limit) || 50));
  return { result: { tree: tab.name, total: found.length, nodes: found.slice(0, limit).map((node) => describeNode(context, node)), ...(found.length > limit ? { truncated: true } : {}) } };
}

function getDataset(present, args) {
  const dataset = findDataset(present, args.dataset);
  const tree = activeTree(present);
  const match = summarizeDatasetMatches(dataset, tree);
  const limit = Math.max(10, Number(args.rows_limit) || 500);
  const truncated = dataset.type !== "MSA" && (dataset.rows?.length || 0) > limit;
  const text = truncated ? datasetEditableText(dataset, dataset.rows.slice(0, limit)) : datasetEditableText(dataset);
  return {
    result: {
      ...datasetSummary(dataset, tree),
      unmatched_ids: match.unmatchedRows.slice(0, 100).map((row) => row.id ?? row.tipNode),
      toml: text,
      ...(truncated ? { note: `Only the first ${limit} rows are shown; pass rows_limit to see more. Edit rows with update_dataset set_rows / remove_rows.` } : {})
    }
  };
}

// ---------------------------------------------------------------------------------------------
// Files

const treeFormats = ["newick", "nexus", "phyloxml", "nexml", "phyjson"];

/** What opening a file's text does: a project or tree file opens as a new file, a dataset file adds datasets. */
export function openFileContent(present, file, format = "auto") {
  const named = { name: file.name, ext: "", path: file.path, content: contentWithoutByteOrderMark(String(file.content ?? "")) };
  const kind = inferImportFormat(named, format);
  if (kind === "toml" || kind === "biloba-nexus") {
    const project = kind === "toml" ? readProjectToml(named.content) : readProjectNexus(named.content);
    const { activeTreeId, edits, tabs } = editorTabsFromProject(project, named, kind);
    return navigate((current) => ({
      ...current,
      treeTabs: [...current.treeTabs, ...tabs],
      activeTreeId,
      settings: mergeSettings(project.settings),
      datasets: project.datasets,
      selectedDataset: project.datasets[0]?.id || null,
      ...edits,
      legends: normalizeLegends(project.legends || []),
      notes: project.notes || ""
    }), { opened: "project", trees: tabs.map((tab) => ({ id: tab.id, name: tab.name })), datasets: project.datasets.length, warnings: project.warnings || [] });
  }
  if (treeFormats.includes(kind)) {
    const tabs = convertTreeFileToTabs(named, kind);
    // Tips sharing a name cannot be told apart by datasets: report them, as the app warns.
    const duplicates = tabs
      .map((tab) => ({ tree: tab.name, tips: duplicateTipNames(tab.newick) }))
      .filter((entry) => entry.tips.length);
    return navigate(...addTreeTabsUpdate(tabs, { opened: kind, ...(duplicates.length ? { duplicate_tip_names: duplicates } : {}) }));
  }
  if (kind === "dataset") return addDatasetText(present, named.content, file.name);
  return fail(`Could not tell what ${file.name} is; give format.`);
}

function addTreeTabsUpdate(tabs, result) {
  const fileId = crypto.randomUUID();
  const nextTabs = tabs.map((tab) => ({ ...tab, fileId, id: crypto.randomUUID(), isDirty: false }));
  const update = (current) => ({
    ...current,
    treeTabs: [...current.treeTabs, ...nextTabs],
    activeTreeId: nextTabs.at(-1)?.id || null,
    settings: openedTreeSettings(nextTabs),
    datasets: [],
    selectedDataset: null,
    collapsedNodes: [],
    rotatedNodes: [],
    legends: [],
    notes: ""
  });
  return [update, { ...result, trees: nextTabs.map((tab) => ({ id: tab.id, name: tab.name })) }];
}

async function openFile(present, args, ctx) {
  if (!args.path) fail("path is required.");
  if (!ctx.host?.readText) fail("This server cannot read files.");
  const content = await ctx.host.readText(args.path);
  const name = String(args.path).split(/[\\/]/).pop() || String(args.path);
  const format = args.format === undefined || args.format === "auto" ? "auto" : args.format === "project" ? "project" : args.format;
  return openFileContent(present, { name, path: args.path, content }, format);
}

function newTree(present, args) {
  const newick = String(args.newick || "").trim();
  if (!newick) fail("newick is required.");
  const name = String(args.name || "Tree");
  checkedNewick(newick, name);
  return navigate(...addTreeTabsUpdate([{
    name,
    source: name,
    fileName: name,
    fileFormat: "newick",
    newick: withoutRootingComment(newick),
    rooted: inferNewickRooted(newick)
  }], { created: name }));
}

function selectTree(present, args) {
  const tab = findTab(present, args.tree);
  return navigate((current) => ({ ...current, activeTreeId: tab.id }), { active_tree: { id: tab.id, name: tab.name } });
}

const saveFormats = {
  project: { fileFormat: "toml", extensions: ["toml"] },
  nexus_project: { fileFormat: "biloba-nexus", extensions: ["nex", "nexus", "nxs"] },
  newick: { fileFormat: "newick", extensions: ["nwk", "newick", "tree", "trees", "treefile", "tre", "txt"] },
  nexus: { fileFormat: "nexus", extensions: ["nex", "nexus", "nxs", "trees"] }
};

/** The text of the active file in a save format. */
export function fileContentForSave(present, as) {
  const fileTabs = activeFileTabs(present);
  if (!fileTabs.length) fail("No tree is open.");
  if (as === "project") return projectToToml(projectFromEditor(present, fileTabs));
  if (as === "nexus_project") return projectToNexus(projectFromEditor(present, fileTabs));
  const edited = fileTabs.map((tab) => {
    const tree = cachedNewickTree(tab.newick);
    const { labelStyles } = datasetEffects({ datasets: present.datasets, tree, settings: present.settings });
    const annotations = normalizeCladeAnnotations(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick));
    return { name: tab.name, phyloTree: treeWithSaveableEdits(tab.newick, labelStyles, nodeIdsFromRefs(tree, present.rotatedNodes), annotations), rooted: tab.rooted === true };
  });
  if (as === "nexus") return writeMultiTreeNexus(edited);
  return `${edited.map(({ phyloTree, rooted }) => writeNewickWithRooting(phyloTree, rooted)).join("\n")}\n`;
}

async function save(present, args, ctx) {
  const tab = requireActiveTab(present);
  const fromFormat = Object.entries(saveFormats).find(([, spec]) => spec.fileFormat === tab.fileFormat)?.[0];
  const as = oneOf(args.as ?? (args.path ? undefined : fromFormat) ?? "project", Object.keys(saveFormats), "as");
  const path = args.path || (fromFormat === as ? tab.filePath : null);
  if (!path) fail(`Give path: this file ${tab.filePath ? `was opened as ${tab.fileFormat}, not ${as}` : "has never been saved"}.`);
  const extension = String(path).split(".").pop().toLowerCase();
  if (!saveFormats[as].extensions.includes(extension)) fail(`A ${as} file must end in ${saveFormats[as].extensions.map((item) => `.${item}`).join(", ")}.`);
  if (!ctx.host?.writeText) fail("This server cannot write files.");
  const content = fileContentForSave(present, as);
  const saved = await ctx.host.writeText(path, content);
  const fileName = String(saved).split(/[\\/]/).pop();
  const fileTabs = activeFileTabs(present);
  const keepsAllEdits = as === "project" || as === "nexus_project";
  return {
    result: {
      saved,
      as,
      trees: fileTabs.length,
      ...(keepsAllEdits ? {} : { note: "Tree files keep the tree, clade names, rotations and new tip labels only; save as project to keep datasets, styles and view settings." })
    },
    actions: keepsAllEdits
      ? fileTabs.map((item) => ({ type: "sync-tree-file", treeId: item.id, file: { fileName, filePath: saved, fileFormat: saveFormats[as].fileFormat }, markSaved: true }))
      : []
  };
}

// ---------------------------------------------------------------------------------------------
// Tree structure

function rebuildResult(present, args, nextNewick, options, result) {
  const tab = requireActiveTab(present);
  const plan = planTreeRebuild({ newick: tab.newick, collapsedNodes: present.collapsedNodes, rotatedNodes: present.rotatedNodes, datasets: present.datasets }, nextNewick, options);
  const policy = oneOf(args.dataset_ids ?? "remap", ["remap", "abort"], "dataset_ids");
  if (plan.datasetChanges.length && policy === "abort") {
    fail(`Nothing was changed: these datasets name nodes by internal id and would be rewritten: ${plan.datasetChanges.map((item) => `${item.name} (${item.changed} rows changed, ${item.removed} removed)`).join("; ")}. Pass dataset_ids: "remap" to go ahead.`);
  }
  return setEdit(plan.update, {
    ...result,
    tips: countLeaves(cachedNewickTree(nextNewick)),
    ...(plan.datasetChanges.length ? { datasets_rewritten: plan.datasetChanges } : {}),
    ...(plan.dropped ? { warning: plan.dropped } : {})
  });
}

async function reroot(present, args, ctx) {
  const tab = requireActiveTab(present);
  if ((args.method === undefined) === (args.at === undefined)) fail("Give either method (midpoint, minvar, mad) or at (a node).");
  if (args.at !== undefined) {
    const context = treeContext(tab);
    const node = resolveOne(context, args.at);
    if (node === context.tree) fail("That node is already the root.");
    const nextNewick = rerootNewickAtNodeId(tab.newick, node.id);
    return rebuildResult(present, args, nextNewick, { source: `${tab.source || tab.name} (rerooted)`, rooted: true }, { rerooted_at: describeNode(context, node) });
  }
  const method = oneOf(args.method, rerootMethods.map((item) => item.id), "method");
  const label = rerootMethods.find((item) => item.id === method).label;
  const outcome = ctx.runTreeTask
    ? await ctx.runTreeTask("reroot", { newick: tab.newick, method })
    : rerootNewickByMethod(tab.newick, method, { onProgress: ctx.onProgress });
  return rebuildResult(present, args, outcome.newick, { source: `${tab.source || tab.name} (rerooted: ${label})`, rooted: true }, { method: label });
}

async function prune(present, args, ctx) {
  const tab = requireActiveTab(present);
  if ((args.at === undefined) === (args.treemmer === undefined)) fail("Give either at (a node whose clade is removed) or treemmer ({ tips } or { keep_percent }).");
  const context = treeContext(tab);
  if (args.at !== undefined) {
    const node = resolveOne(context, args.at);
    const nextNewick = pruneNewickAtNodeId(tab.newick, node.id);
    return rebuildResult(present, args, nextNewick, { source: `${tab.source || tab.name} (pruned)` }, { removed: describeNode(context, node) });
  }
  const leaves = context.leaves.length;
  const { tips, keep_percent: keepPercent, seed } = args.treemmer || {};
  if ((tips === undefined) === (keepPercent === undefined)) fail("treemmer needs either tips or keep_percent.");
  let options;
  if (tips !== undefined) {
    const target = Math.round(number(tips, "treemmer.tips", { min: 3 }));
    if (target >= leaves) fail(`treemmer.tips must be smaller than the tree's ${leaves} tips.`);
    options = { targetTips: target };
  } else {
    options = { targetRelativeTreeLength: number(keepPercent, "treemmer.keep_percent", { min: 1, max: 99 }) / 100 };
  }
  if (seed !== undefined && seed !== null) {
    if (!Number.isInteger(seed)) fail("treemmer.seed must be an integer.");
    options.seed = seed;
  }
  const outcome = ctx.runTreeTask
    ? await ctx.runTreeTask("prune", { newick: tab.newick, options })
    : pruneNewickWithTreemmer(tab.newick, { ...options, onProgress: ctx.onProgress });
  return rebuildResult(present, args, outcome.newick, { source: `${tab.source || tab.name} (pruned: Treemmer ${outcome.remainingTips} leaves)` }, {
    pruned_tips: outcome.prunedTips,
    remaining_tips: outcome.remainingTips,
    ...(outcome.relativeTreeLength !== null && outcome.relativeTreeLength !== undefined ? { relative_tree_length: outcome.relativeTreeLength } : {})
  });
}

// ---------------------------------------------------------------------------------------------
// Nodes and styles

const fontStyles = ["Normal", "Bold", "Italic", "Bold-Italic"];
const shapeValues = symbolShapeOptions.map((option) => option.value);

function fontStyleOf(bold, italic) {
  return bold ? (italic ? "Bold-Italic" : "Bold") : italic ? "Italic" : "Normal";
}

/** The leaf_label row for a tip or clade after a label patch (null in the patch removes a value). */
function labelRowWithPatch(existing, target, label, node) {
  const row = { ...(existing || {}), id: target, tipNode: target };
  const has = (key) => Object.prototype.hasOwnProperty.call(label, key);
  if (has("color")) row.fontColor = label.color === null ? undefined : color(label.color, "label.color");
  if (has("background")) row.backgroundColor = label.background === null ? undefined : color(label.background, "label.background");
  if (has("size")) row.fontSize = label.size === null ? undefined : number(label.size, "label.size", { min: 0.1 });
  if (has("bold") || has("italic")) {
    const current = row.fontStyle || "Normal";
    const bold = has("bold") ? label.bold === true : current.startsWith("Bold");
    const italic = has("italic") ? label.italic === true : current.includes("Italic");
    row.fontStyle = fontStyleOf(bold, italic);
  }
  if (has("text")) {
    const text = label.text === null ? "" : String(label.text);
    const isNew = text.trim() !== "" && text !== (node.name || "");
    row.newLabel = isNew ? text : "";
    row.hasNewLabel = isNew;
  }
  for (const key of Object.keys(row)) if (row[key] === undefined) delete row[key];
  const hasEffect = row.hasNewLabel === true || ["fontColor", "backgroundColor", "fontSize", "fontStyle"].some((key) => row[key] !== undefined);
  return hasEffect ? row : null;
}

const symbolKeys = { shape: "shape", fill: "fillColor", border_color: "borderColor", border_width: "borderWidth", size: "size" };
const branchKeys = { color: "color", line_style: "lineStyle", width: "width" };

function symbolPatch(symbol) {
  if (symbol === null) return Object.fromEntries(Object.values(symbolKeys).map((key) => [key, undefined]));
  const patch = {};
  for (const [key, rowKey] of Object.entries(symbolKeys)) {
    if (!(key in symbol)) continue;
    const value = symbol[key];
    if (value === null) { patch[rowKey] = undefined; continue; }
    if (key === "shape") patch[rowKey] = oneOf(String(value).toLowerCase(), shapeValues, "symbol.shape");
    else if (key === "fill" || key === "border_color") patch[rowKey] = color(value, `symbol.${key}`);
    else patch[rowKey] = number(value, `symbol.${key}`, { min: 0 });
  }
  return patch;
}

function branchPatch(branch) {
  if (branch === null) return Object.fromEntries(Object.values(branchKeys).map((key) => [key, undefined]));
  const patch = {};
  for (const [key, rowKey] of Object.entries(branchKeys)) {
    if (!(key in branch)) continue;
    const value = branch[key];
    if (value === null) { patch[rowKey] = undefined; continue; }
    if (key === "color") patch[rowKey] = color(value, "branch.color");
    else if (key === "line_style") patch[rowKey] = oneOf(value, ["solid", "dashed", "dotted"], "branch.line_style");
    else patch[rowKey] = number(value, "branch.width", { min: 0.01 });
  }
  return patch;
}

function styleNodes(present, args) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const scope = oneOf(args.scope ?? "node", ["node", "clade"], "scope");
  if (args.label === undefined && args.symbol === undefined && args.branch === undefined) fail("Give at least one of label, symbol, branch.");
  const nodes = resolveMany(context, args.targets);
  const symbol = args.symbol === undefined ? null : symbolPatch(args.symbol);
  const branch = args.branch === undefined ? null : branchPatch(args.branch);
  const labelTargets = [];
  if (args.label !== undefined) {
    for (const node of nodes) {
      const isTip = !node.children.length;
      if (!isTip && scope === "node") fail(`Label styles apply to tips; for the tips of clade ${describeNode(context, node).ref} use scope "clade".`);
      labelTargets.push({ node, target: isTip && scope === "node" ? leafRowTargetId(node) : cladeRowTargetId(context.tree, node) });
    }
  }
  const update = (current) => {
    let datasets = current.datasets;
    for (const node of nodes) {
      const target = cladeRowTargetId(context.tree, node);
      if (symbol) datasets = withManualStyleRow(datasets, "node", target, scope, symbol);
      if (branch) datasets = withManualStyleRow(datasets, "branch", target, scope, branch);
    }
    let next = { ...current, datasets };
    if (labelTargets.length) {
      const manual = datasets.find(isManualLeafLabelDataset);
      const edits = labelTargets.map(({ node, target }) => {
        const existing = (manual?.rows || []).find((row) => String(row.id ?? row.tipNode ?? "") === String(target)) || null;
        const row = args.label === null ? null : labelRowWithPatch(existing, target, args.label, node);
        // A removed row: a stand-in tip named by the row id, so applyManualLeafLabelEdits drops it.
        return { node: row ? node : { id: target, name: target, children: [] }, row };
      });
      next = withManualLeafLabelEdits(next, edits);
    }
    return next;
  };
  return setEdit(update, { styled: nodes.length, scope, nodes: nodes.slice(0, 20).map((node) => describeNode(context, node)) });
}

function manualRowFor(datasets, isManual, target) {
  return datasets.find(isManual)?.rows?.find((row) => String(row.id) === String(target) && (row.scope || "node") === "node") || {};
}

function setCladeName(present, args) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const node = resolveOne(context, args.node);
  if (!node.children.length) fail("Clade names are for internal nodes; to change a tip's label use style_nodes with label.text.");
  const target = cladeRowTargetId(context.tree, node);
  const nodeRow = manualRowFor(present.datasets, isManualNodeSymbolDataset, target);
  const branchRow = manualRowFor(present.datasets, isManualBranchStyleDataset, target);
  const currentStyle = nodeRow.labelFontStyle || "";
  const draft = {
    text: args.name === undefined ? context.cladeNameById.get(node.id) || "" : String(args.name ?? ""),
    fontSize: number(args.font_size, "font_size", { min: 1, max: 200 }) ?? nodeRow.labelFontSize ?? 14,
    color: color(args.color, "color") ?? nodeRow.labelColor ?? "#333333",
    bold: args.bold ?? currentStyle.startsWith("Bold"),
    italic: args.italic ?? currentStyle.includes("Italic"),
    offsetX: number(args.offset_x, "offset_x") ?? nodeRow.labelOffsetX ?? 12,
    offsetY: number(args.offset_y, "offset_y") ?? nodeRow.labelOffsetY ?? 0,
    triangleFillColor: args.triangle_fill === null ? undefined : color(args.triangle_fill, "triangle_fill") ?? branchRow.triangleFill,
    triangleBorderColor: args.triangle_border_color === null ? undefined : color(args.triangle_border_color, "triangle_border_color") ?? branchRow.triangleBorderColor,
    triangleBorderWidth: args.triangle_border_width === null ? undefined : number(args.triangle_border_width, "triangle_border_width", { min: 0 }) ?? branchRow.triangleBorderWidth
  };
  const update = styleDraftUpdate({ type: "clade-text", node }, draft, { target, settings: present.settings, ids: {} });
  return setEdit(update, { node: describeNode(context, node), clade_name: draft.text || null });
}

function nodeSetEdit(present, args, field, change) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const nodes = resolveMany(context, args.nodes);
  const before = nodeIdsFromRefs(context.tree, present[field]);
  const after = new Set(before);
  nodes.forEach((node) => change(after, node));
  const update = (current) => ({ ...current, [field]: refsWithIdChanges(context.tree, current[field], before, after) });
  return { update, nodes, context, after };
}

function collapse(present, args) {
  const collapsed = args.collapsed !== false;
  const { update, nodes, context } = nodeSetEdit(present, args, "collapsedNodes", (set, node) => {
    if (!node.children.length) fail(`${node.name || node.id} is a tip; only clades can be collapsed.`);
    if (collapsed) set.add(node.id);
    else set.delete(node.id);
  });
  return setEdit(update, { [collapsed ? "collapsed" : "expanded"]: nodes.map((node) => describeNode(context, node).ref) });
}

function rotate(present, args) {
  const { update, nodes, context, after } = nodeSetEdit(present, args, "rotatedNodes", (set, node) => {
    if (!node.children.length) fail(`${node.name || node.id} is a tip; only internal nodes can be rotated.`);
    if (set.has(node.id)) set.delete(node.id);
    else set.add(node.id);
  });
  return setEdit(update, { nodes: nodes.map((node) => ({ ref: describeNode(context, node).ref, rotated: after.has(node.id) })) });
}

function addColoredRange(present, args) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const node = resolveOne(context, args.node);
  const range = coloredRangeFromDraft(node, {
    label: args.label,
    color: color(args.color, "color"),
    fillOpacity: number(args.fill_opacity, "fill_opacity", { min: 0, max: 1 }),
    borderOpacity: number(args.border_opacity, "border_opacity", { min: 0, max: 1 }),
    borderWidth: number(args.border_width, "border_width", { min: 0 }),
    showBorder: args.show_border,
    borderColor: color(args.border_color, "border_color"),
    roundedCorner: args.rounded_corner,
    gradient: args.gradient,
    showLabel: args.show_label,
    edgeAlignedLabel: args.rotate_label,
    labelFontSize: number(args.label_font_size, "label_font_size", { min: 1, max: 200 }),
    rangeScope: oneOf(args.scope, ["label", "clade", "full"], "scope")
  });
  const target = cladeRowTargetId(context.tree, node);
  const update = withDatasets((datasets) => {
    const manual = datasets.find(isManualColoredRangeDataset);
    const dataset = appendManualColoredRangeDataset(manual, range, target);
    return manual ? datasets.map((item) => (item.id === manual.id ? dataset : item)) : [...datasets, dataset];
  });
  return setEdit(update, { node: describeNode(context, node), label: range.label, color: range.color });
}

function addColoredStrip(present, args) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const node = resolveOne(context, args.node);
  const target = cladeRowTargetId(context.tree, node);
  const draft = {
    label: args.label,
    color: color(args.color, "color"),
    stripStyle: oneOf(args.strip_style, ["box", "line", "square bracket", "extended square bracket", "curly bracket"], "strip_style"),
    startPosition: oneOf(args.start_position, ["outside", "middle"], "start_position"),
    marginLeft: number(args.margin_left, "margin_left"),
    stripWidth: number(args.strip_width, "strip_width", { min: 1 }),
    showLabels: args.show_labels,
    labelFontSize: number(args.label_font_size, "label_font_size", { min: 1 }),
    labelColor: color(args.label_color, "label_color"),
    labelPosition: oneOf(args.label_position, ["inside", "outside"], "label_position"),
    labelRotation: number(args.label_rotation, "label_rotation")
  };
  for (const key of Object.keys(draft)) if (draft[key] === undefined) delete draft[key];
  const rowNode = { ...node, id: target, name: node.children.length ? context.cladeNameById.get(node.id) || describeNode(context, node).ref : node.name };
  const update = withDatasets((datasets) => {
    const manual = datasets.find(isManualColoredStripDataset);
    const dataset = appendManualColoredStripDataset(manual, rowNode, draft);
    return manual ? datasets.map((item) => (item.id === manual.id ? dataset : item)) : [...datasets, dataset];
  });
  return setEdit(update, { node: describeNode(context, node) });
}

function replaceTipLabels(present, args) {
  const tab = requireActiveTab(present);
  const context = treeContext(tab);
  const { pattern, error } = buildReplacePattern({ find: args.find, regex: args.regex === true }, true);
  if (error) fail(error);
  const { labelStyles } = datasetEffects({ datasets: present.datasets, tree: context.tree, settings: present.settings });
  const replacement = String(args.replace ?? "");
  const targets = matchingReplaceTargets(collectTipSearchOptions(context.tree, labelStyles), pattern, replacement);
  const leafById = new Map(context.leaves.map((leaf) => [leaf.id, leaf]));
  const update = (current) => {
    const manual = current.datasets.find(isManualLeafLabelDataset);
    const edits = targets.flatMap((target) => {
      const node = leafById.get(target.id);
      if (!node) return [];
      const text = replaceLabelText(target.label, pattern, replacement);
      return [{ node, row: leafLabelTextRow(node, manualLeafLabelRowForTip(manual, node), text) }];
    });
    return withManualLeafLabelEdits(current, edits);
  };
  return setEdit(update, {
    replaced: targets.length,
    examples: targets.slice(0, 10).map((target) => ({ from: target.label, to: replaceLabelText(target.label, pattern, replacement) }))
  });
}

// Rule fields as the tools write them → the rule fields of datasets/labelRules.js.
const ruleFields = {
  font_color: "fontColor", font_style: "fontStyle", font_size: "fontSize", background_color: "backgroundColor",
  node_shape: "nodeShape", node_size: "nodeSize", node_fill: "nodeFill", node_border_color: "nodeBorderColor", node_border_width: "nodeBorderWidth"
};

function ruleFromArgs(item, index) {
  const match = String(item?.match ?? "");
  if (!match) fail(`rules[${index}].match is required: a tip name or a pattern such as CONTAINS==Ref (operators: ${labelPatternOperators.join(", ")}; add _I before == to ignore case).`);
  const pattern = parseLabelPattern(match);
  if (pattern?.error) fail(`rules[${index}]: ${pattern.error}`);
  const rule = { key: `rule-${index + 1}`, operator: pattern?.operator ?? "EQUALS", ignoreCase: pattern?.ignoreCase ?? false, text: pattern ? pattern.text : match };
  for (const [key, field] of Object.entries(ruleFields)) {
    const value = item[key];
    if (value === undefined || value === null) continue;
    if (key.endsWith("color") || key === "node_fill") rule[field] = color(value, `rules[${index}].${key}`);
    else if (key === "font_style") rule[field] = oneOf(value, fontStyles, `rules[${index}].font_style`);
    else if (key === "node_shape") rule[field] = oneOf(String(value).toLowerCase(), shapeValues, `rules[${index}].node_shape`);
    else rule[field] = number(value, `rules[${index}].${key}`, { min: 0 });
  }
  return rule;
}

export function ruleForResult(rule) {
  const item = { match: rule.operator === "EQUALS" && !rule.ignoreCase ? rule.text : `${rule.operator}${rule.ignoreCase ? "_I" : ""}==${rule.text}` };
  for (const [key, field] of Object.entries(ruleFields)) if (rule[field] !== undefined) item[key] = rule[field];
  return item;
}

function setStyleRules(present, args) {
  requireActiveTab(present);
  if (!Array.isArray(args.rules)) fail("rules must be a list (an empty list removes every rule).");
  const rules = args.rules.map(ruleFromArgs);
  const rows = rulesToRows(rules);
  const tree = activeTree(present);
  const leaves = collectLeaves(tree);
  return setEdit((current) => ({ ...current, datasets: datasetsWithStyleRules(current.datasets, rows) }), {
    rules: rules.map((rule) => ({ ...ruleForResult(rule), matching_tips: (resolveDatasetLabelPattern(`${rule.operator}${rule.ignoreCase ? "_I" : ""}==${rule.text}`, leaves) || []).length }))
  });
}

function getStyleRules(present) {
  const labelRows = present.datasets.find(isLabelRulesDataset)?.rows || [];
  const symbolRows = present.datasets.find(isSymbolRulesDataset)?.rows || [];
  return { result: { rules: rulesFromRows(labelRows, symbolRows).map(ruleForResult) } };
}

// ---------------------------------------------------------------------------------------------
// Datasets

function addDatasetText(present, text, fileName = "Dataset") {
  const tab = activeTab(present) || fail("Open a tree before adding datasets: datasets belong to the open file.");
  const tree = cachedNewickTree(tab.newick);
  try {
    parseToml(text);
  } catch (error) {
    fail(`The TOML text is not valid: ${error.message}`);
  }
  if (!isBilobaDataset(text)) fail("The text is not a Biloba dataset: it needs [[dataset.<type>]] tables (see the resource biloba://docs/dataset-format).");
  const datasets = [];
  for (const [partIndex, part] of datasetFileParts(text).entries()) {
    const info = describeDataset(part.parseText);
    const dataset = { id: crypto.randomUUID(), name: fileName, enabled: true, sourceContent: part.source, ...info };
    dataset.color = dataset.color || datasetTypeColor(dataset.type, present.datasets.length + partIndex);
    const match = summarizeDatasetMatches(dataset, tree);
    dataset.matched = match.matched;
    dataset.skipped = match.unmatched;
    dataset.unmatchedRows = match.unmatchedRows;
    datasets.push(dataset);
  }
  const last = datasets.at(-1);
  return setEdit((current) => ({ ...current, datasets: [...current.datasets, ...datasets], selectedDataset: last?.id ?? current.selectedDataset }), {
    added: datasets.map((dataset) => ({
      ...datasetSummary(dataset, tree),
      ...(dataset.unmatchedRows?.length ? { unmatched_ids: dataset.unmatchedRows.slice(0, 50).map((row) => row.id ?? row.tipNode) } : {})
    }))
  });
}

async function addDataset(present, args, ctx) {
  if ((args.toml === undefined) === (args.path === undefined)) fail("Give either toml (the dataset text) or path (a dataset file).");
  if (args.path !== undefined) {
    if (!ctx.host?.readText) fail("This server cannot read files.");
    const text = await ctx.host.readText(args.path);
    return addDatasetText(present, contentWithoutByteOrderMark(text), String(args.path).split(/[\\/]/).pop());
  }
  return addDatasetText(present, contentWithoutByteOrderMark(String(args.toml)), "Dataset");
}

/** A dataset's [[dataset.<type>]] table read from its text: { root, table }. */
function readDatasetTable(text) {
  const doc = parseToml(text);
  const root = Object.keys(doc.dataset || {})[0];
  const table = doc.dataset?.[root]?.[0];
  if (!root || !table) fail("Could not read the dataset's table.");
  return { root, table };
}

function writeDatasetTable(root, table) {
  const lines = [`[[dataset.${root}]]`];
  for (const [key, value] of Object.entries(table)) {
    if (key === "data" || value === undefined || value === null) continue;
    if (key === "sep" && value === "\\s") lines.push("sep = '\\s'");
    else lines.push(`${/^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key)} = ${editableTomlValue(value)}`);
  }
  lines.push(`data = ${tomlTextBlock(String(table.data ?? ""))}`);
  return `${lines.join("\n")}\n`;
}

function splitCells(line, sep) {
  if (sep === "\\s") return line.trim().split(/\s+/);
  return line.split(sep);
}

/** The data table with rows set (replacing rows of the same id) and removed. */
// `clusters`: a tip has several rows (gene_order), so the rows given for a tip replace all of its rows
// as a whole, where its first row was.
function editedDataTable(table, setRows = [], removeIds = [], { clusters = false } = {}) {
  const sep = table.sep === undefined ? "\\s" : String(table.sep);
  const lines = String(table.data ?? "").split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.trim() && !line.trimStart().startsWith("#"));
  if (headerIndex < 0) fail("The dataset has no header line in data.");
  const headers = splitCells(lines[headerIndex], sep).map((cell) => cell.trim());
  const joiner = sep === "\\s" ? "\t" : sep;
  const body = lines.slice(headerIndex + 1);
  const rowId = (line) => splitCells(line, sep)[0]?.trim();
  // One row of set_rows as a line of the table; cells it does not give come from `existing`.
  const rowLine = (row, index, existing = []) => {
    if (!row || row.id === undefined || row.id === null || row.id === "") fail(`set_rows[${index}] needs an id.`);
    const unknown = Object.keys(row).filter((key) => !headers.includes(key));
    if (unknown.length) fail(`set_rows[${index}] has columns this dataset does not have: ${unknown.join(", ")}. Its columns: ${headers.join(", ")}.`);
    return headers.map((header, column) => {
      if (!(header in row)) return existing[column] ?? "";
      const value = row[header] === null ? "" : String(row[header]);
      if (/[\r\n]/.test(value) || value.includes(joiner) || (sep === "\\s" && /\s/.test(value))) {
        fail(`set_rows[${index}].${header} contains the column separator; ${sep === "\\s" ? "this dataset separates columns by spaces, so a cell cannot hold spaces (change sep to \"\\t\" with update_dataset toml)" : "remove it"}.`);
      }
      return value;
    }).join(joiner);
  };
  const removed = new Set(removeIds.map(String));
  let kept = body.filter((line) => !(line.trim() && !line.trimStart().startsWith("#") && removed.has(rowId(line))));
  const removedCount = body.length - kept.length;
  let added = 0;
  let replaced = 0;
  if (clusters) {
    /** @type {Map<string, string[]>} */
    const written = new Map();
    setRows.forEach((row, index) => {
      const line = rowLine(row, index);
      const id = String(row.id);
      written.set(id, [...(written.get(id) || []), line]);
    });
    const placed = new Set();
    let oldRows = 0;
    kept = kept.flatMap((line) => {
      const id = line.trim() && !line.trimStart().startsWith("#") ? rowId(line) : null;
      if (id === null || !written.has(id)) return [line];
      oldRows += 1;
      if (placed.has(id)) return [];
      placed.add(id);
      return written.get(id);
    });
    const newLines = [...written].filter(([id]) => !placed.has(id)).flatMap(([, rows]) => rows);
    let end = kept.length;
    while (end > 0 && !kept[end - 1].trim()) end -= 1;
    kept.splice(end, 0, ...newLines);
    return { data: [...lines.slice(0, headerIndex + 1), ...kept].join("\n"), added: newLines.length, replaced: oldRows, removed: removedCount };
  }
  for (const [index, row] of setRows.entries()) {
    if (!row?.id) rowLine(row, index);
    const existingIndex = kept.findIndex((line) => line.trim() && !line.trimStart().startsWith("#") && rowId(line) === String(row.id));
    const existing = existingIndex >= 0 ? splitCells(kept[existingIndex], sep) : [];
    const line = rowLine(row, index, existing);
    if (existingIndex >= 0) {
      kept = kept.map((item, position) => (position === existingIndex ? line : item));
      replaced += 1;
    } else {
      // Before trailing blank lines.
      let insertAt = kept.length;
      while (insertAt > 0 && !kept[insertAt - 1].trim()) insertAt -= 1;
      kept.splice(insertAt, 0, line);
      added += 1;
    }
  }
  return { data: [...lines.slice(0, headerIndex + 1), ...kept].join("\n"), added, replaced, removed: removedCount };
}

function updateDataset(present, args) {
  const current = findDataset(present, args.dataset);
  const tree = activeTree(present);
  let text = null;
  const changes = {};
  if (args.toml !== undefined) {
    text = contentWithoutByteOrderMark(String(args.toml));
    changes.toml = "replaced";
  }
  const editsTable = args.name !== undefined || args.settings !== undefined || args.set_rows !== undefined || args.remove_rows !== undefined;
  if (editsTable) {
    const { root, table } = readDatasetTable(text ?? datasetEditableText(current));
    if (args.name !== undefined) {
      table.name = String(args.name);
      changes.name = table.name;
    }
    if (args.settings !== undefined) {
      if (!args.settings || typeof args.settings !== "object") fail("settings must be an object of setting = value.");
      for (const [key, value] of Object.entries(args.settings)) {
        if (["name", "data", "enabled"].includes(key)) fail(`${key} is not a setting; use the ${key === "enabled" ? "shown" : key} argument.`);
        if (value === null) delete table[key];
        else table[key] = value;
      }
      changes.settings = Object.keys(args.settings);
    }
    if (args.set_rows !== undefined || args.remove_rows !== undefined) {
      if (root === "MSA") fail("An MSA dataset's data is an alignment; replace it with toml.");
      const edited = editedDataTable(table, args.set_rows || [], args.remove_rows || [], { clusters: root === "gene_order" });
      table.data = edited.data;
      Object.assign(changes, { rows_added: edited.added, rows_replaced: edited.replaced, rows_removed: edited.removed });
    }
    text = writeDatasetTable(root, table);
  }
  let next = current;
  let match = null;
  if (text !== null) {
    try {
      ({ dataset: next, match } = datasetWithEditedText(current, text, tree));
    } catch (error) {
      fail(`Nothing was changed: ${error.message}`);
    }
  }
  if (args.shown !== undefined) {
    next = { ...next, enabled: args.shown === true };
    changes.shown = next.enabled;
  }
  const position = args.position === undefined ? null : Math.round(number(args.position, "position", { min: 1 }));
  if (position !== null) changes.position = Math.min(position, present.datasets.length);
  if (!Object.keys(changes).length) fail("Nothing to change: give toml, name, settings, set_rows, remove_rows, shown or position.");
  const update = (state) => {
    let datasets = state.datasets.map((item) => (item.id === current.id ? next : item));
    if (position !== null) {
      const from = datasets.findIndex((item) => item.id === current.id);
      const [moved] = datasets.splice(from, 1);
      datasets.splice(Math.min(position - 1, datasets.length), 0, moved);
    }
    return { ...state, datasets };
  };
  return setEdit(update, {
    dataset: datasetSummary(next, tree),
    changes,
    ...(match?.unmatchedRows?.length ? { unmatched_ids: match.unmatchedRows.slice(0, 50).map((row) => row.id ?? row.tipNode) } : {})
  });
}

function removeDataset(present, args) {
  const dataset = findDataset(present, args.dataset);
  return setEdit((current) => {
    const datasets = current.datasets.filter((item) => item.id !== dataset.id);
    return { ...current, datasets, selectedDataset: current.selectedDataset === dataset.id ? datasets[0]?.id || null : current.selectedDataset };
  }, { removed: { id: dataset.id, name: dataset.name } });
}

// ---------------------------------------------------------------------------------------------
// Legends

const legendShapes = legendShapeOptions.map((option) => option.value);

function legendPatch(args) {
  const patch = {};
  const skip = new Set(["legend", "from_dataset", "entries"]);
  for (const [key, value] of Object.entries(args)) {
    if (skip.has(key) || value === undefined) continue;
    patch[camel(key)] = key.endsWith("color") ? color(value, key) : value;
  }
  if (args.entries !== undefined) {
    if (!Array.isArray(args.entries)) fail("entries must be a list of { label, color, shape }.");
    patch.entries = args.entries.map((entry, index) => ({
      label: String(entry.label ?? `Category ${index + 1}`),
      fillColor: color(entry.color ?? entry.fill_color, `entries[${index}].color`),
      shape: oneOf(entry.shape, legendShapes, `entries[${index}].shape`),
      strokeColor: color(entry.stroke_color, `entries[${index}].stroke_color`),
      strokeWidth: number(entry.stroke_width, `entries[${index}].stroke_width`, { min: 0 })
    }));
  }
  return patch;
}

function legendForResult(legend) {
  return {
    id: legend.id, title: legend.title, show_title: legend.showTitle, x: legend.x, y: legend.y,
    entries: legend.entries.map((entry) => ({ label: entry.label, color: entry.fillColor, shape: entry.shape }))
  };
}

function addLegend(present, args) {
  requireActiveTab(present);
  const legends = present.legends || [];
  const position = nextLegendPosition(legends);
  let legend;
  if (args.from_dataset !== undefined) {
    const dataset = findDataset(present, args.from_dataset);
    legend = inferLegendFromDataset(dataset, legends.length, position);
    if (!legend) fail(`A legend cannot be inferred from ${dataset.name}.`);
  } else {
    legend = createManualLegend(legends.length, position);
  }
  legend = normalizeLegend({ ...legend, ...legendPatch(args) }, legends.length);
  return setEdit((current) => ({ ...current, legends: [...(current.legends || []), legend] }), { legend: legendForResult(legend) });
}

function updateLegend(present, args) {
  const legend = findLegend(present, args.legend);
  const next = normalizeLegend({ ...legend, ...legendPatch(args) });
  return setEdit((current) => ({ ...current, legends: current.legends.map((item) => (item.id === legend.id ? next : item)) }), { legend: legendForResult(next) });
}

function removeLegend(present, args) {
  const legend = findLegend(present, args.legend);
  return setEdit((current) => ({ ...current, legends: current.legends.filter((item) => item.id !== legend.id) }), { removed: { id: legend.id, title: legend.title } });
}

function addGeologicalTimescale(present, args) {
  const tab = activeTab(present) || fail("Open a tree first.");
  const settings = present.settings || {};
  const time = timeTreeState(cachedNewickTree(tab.newick), settings);
  if (!time) fail("The tree is not shown as a time tree. If its branch lengths are time, set the view setting branchLengthsAreTime to \"yes\".");
  if (settings.timeDirection === "date") fail("The geological time scale needs ages before present: set timeDirection to \"age\".");
  if (!icsUnitPattern.test(String(settings.timeUnit || "").trim())) {
    fail("The geological time scale needs ages in millions of years: set timeUnit to \"Ma\" (and timeScaleFactor or timeRootAge so the root's age is in Ma; get_session shows time_tree.root_age).");
  }
  const ranks = args.ranks === undefined ? ["era", "period"] : args.ranks;
  if (!Array.isArray(ranks) || !ranks.length) fail(`ranks must be a list of ${icsRanks.join(", ")}.`);
  ranks.forEach((rank) => oneOf(rank, icsRanks, "rank"));
  const text = icsTimescaleText({ ranks, ...shownAgeRange(time.info, time.scale, time.intervals) });
  if (!text) fail("No interval of these ranks falls within the tree's ages.");
  const added = addDatasetText(present, text, text.match(/^name = "(.*)"$/m)?.[1] || "Geological time scale");
  // The bands are drawn with the time axis.
  const update = (current) => {
    const next = added.update(current);
    return next.settings?.showTimeAxis ? next : { ...next, settings: { ...next.settings, showTimeAxis: true } };
  };
  return setEdit(update, { ...added.result, show_time_axis: true, credit: icsChartCredit });
}

// ---------------------------------------------------------------------------------------------
// View settings

const settingChoices = {
  layout: layoutOptions.map((option) => option.id),
  labelFont: fontOptions.map((option) => option.value),
  nodeLabelSource: labelSourceOptions.map((option) => option.value),
  nodeLabelStyle: nodeLabelStyleOptions.map((option) => option.value),
  symbolShape: shapeValues,
  leafSymbolShape: shapeValues,
  internalSymbolShape: shapeValues,
  leafSorting: ["sorted", "reverse-sorted", "not-sorted"],
  branchLengthsAreTime: ["auto", "yes", "no"],
  timeScaleMode: ["factor", "root-age"],
  timeDirection: ["age", "date"],
  timeAxisPosition: ["below", "above"],
  timeGridStyle: ["solid", "dashed", "bands"],
  nodeBarStyle: ["bar", "error-bar"]
};

const nullableSettings = new Set(["treeX", "treeY", "treeZoom", "scaleBarValue", "timeRootAge", "nodeLabelDecimals", "timeAxisInterval", "timeAxisDecimals"]);

/** The view settings a client can set: key, type, default and allowed values. */
export function viewSettingsSchema() {
  return Object.entries(defaultSettings).map(([key, value]) => ({
    key,
    type: Array.isArray(value) ? "list" : value === null ? "number or null" : typeof value,
    default: value,
    ...(settingChoices[key] ? { choices: settingChoices[key] } : {}),
    ...(/color$/i.test(key) || key === "background" ? { format: "#rrggbb" } : {})
  }));
}

function checkedSetting(key, value) {
  if (!(key in defaultSettings)) fail(`Unknown view setting "${key}". See the resource biloba://schema/view-settings.`);
  const fallback = defaultSettings[key];
  if (value === null) {
    if (nullableSettings.has(key)) return null;
    fail(`${key} cannot be null.`);
  }
  if (settingChoices[key]) return oneOf(value, settingChoices[key], key);
  if (Array.isArray(fallback)) {
    if (!Array.isArray(value)) fail(`${key} must be a list.`);
    return value;
  }
  if (typeof fallback === "boolean") {
    if (typeof value !== "boolean") fail(`${key} must be true or false.`);
    return value;
  }
  if (typeof fallback === "number" || nullableSettings.has(key)) return number(value, key);
  if (/color$/i.test(key) || key === "background") return color(value, key);
  return String(value);
}

function setViewSettings(present, args) {
  requireActiveTab(present);
  if (!args.settings || typeof args.settings !== "object") fail("settings must be an object such as { \"layout\": \"radial\", \"labelSize\": 10 }.");
  const patch = Object.fromEntries(Object.entries(args.settings).map(([key, value]) => [key, checkedSetting(key, value)]));
  return setEdit((current) => ({ ...current, settings: { ...current.settings, ...patch } }), { changed: patch });
}

function setNotes(present, args) {
  requireActiveTab(present);
  if (typeof args.text !== "string") fail("text must be a string (an empty one clears the notes).");
  const current = present.notes || "";
  const notes = args.append && current.trim() ? `${current.replace(/\s+$/, "")}\n${args.text}` : args.text;
  const show = args.show === undefined ? undefined : args.show === true;
  return setEdit((editor) => ({
    ...editor,
    notes,
    ...(show === undefined ? {} : { settings: { ...editor.settings, showNotes: show } })
  }), { notes, ...(show === undefined ? {} : { shown_on_canvas: show }) });
}

function getViewSettings(present) {
  return { result: { settings: present.settings } };
}

// ---------------------------------------------------------------------------------------------
// The command table. kind: "read" never changes anything; "edit" commands can run in run_commands.

export const commands = {
  get_session: { kind: "read", run: getSession },
  get_tree: { kind: "read", run: getTree },
  find_nodes: { kind: "read", run: findNodes },
  get_dataset: { kind: "read", run: getDataset },
  get_style_rules: { kind: "read", run: getStyleRules },
  get_view_settings: { kind: "read", run: getViewSettings },
  open_file: { kind: "file", run: openFile },
  new_tree: { kind: "file", run: newTree },
  select_tree: { kind: "file", run: selectTree },
  save: { kind: "file", run: save },
  reroot: { kind: "edit", run: reroot },
  prune: { kind: "edit", run: prune },
  style_nodes: { kind: "edit", run: styleNodes },
  set_clade_name: { kind: "edit", run: setCladeName },
  collapse: { kind: "edit", run: collapse },
  rotate: { kind: "edit", run: rotate },
  add_colored_range: { kind: "edit", run: addColoredRange },
  add_colored_strip: { kind: "edit", run: addColoredStrip },
  replace_tip_labels: { kind: "edit", run: replaceTipLabels },
  set_style_rules: { kind: "edit", run: setStyleRules },
  add_dataset: { kind: "edit", run: addDataset },
  update_dataset: { kind: "edit", run: updateDataset },
  remove_dataset: { kind: "edit", run: removeDataset },
  add_geological_timescale: { kind: "edit", run: addGeologicalTimescale },
  add_legend: { kind: "edit", run: addLegend },
  update_legend: { kind: "edit", run: updateLegend },
  remove_legend: { kind: "edit", run: removeLegend },
  set_view_settings: { kind: "edit", run: setViewSettings },
  set_notes: { kind: "edit", run: setNotes }
};
