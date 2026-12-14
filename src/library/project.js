import { t } from "../i18nCore.js";
import { versionLines, unpackVersions } from "./versions.js";
import { parse } from "smol-toml";
import { projectToToml, readProjectNexus, readProjectToml } from "../io/projectFile.js";
import { newickSummary, convertTreeFileToTabs } from "../io/newick.js";
import { inferImportFormat, hasBilobaNexusBlock } from "../io/formats.js";
import { createDefaultSettings } from "../model/settings.js";
import { projectFromEditor } from "../state/projectEditor.js";

const prefix = "biloba_library = ";
export function libraryInfo(text) {
  const first = text?.split("\n", 1)[0];
  if (!first?.startsWith(prefix)) return null;
  const info = parse(first).biloba_library;
  if (info.version !== 1 || !Array.isArray(info.trees) || !Array.isArray(info.types))
    throw Error(t("Invalid BBA project"));
  // Old library headers only stored the number of edges. Include the root as well.
  for (const tree of info.trees) {
    if (tree.nodes == null && Number.isSafeInteger(tree.branches) && tree.branches >= 0)
      tree.nodes = tree.branches + 1;
  }
  return info;
}
// Older headers contain only edge or node counts. Neither determines the number
// of tips in a multifurcating tree. Read the current project once per revision.
export async function catalogInfo(entry, read) {
  let info = libraryInfo(entry.header);
  if (info?.trees.every((tree) => Number.isSafeInteger(tree.leaves) && tree.leaves > 0)) return info;
  const doc = await read(entry.rel);
  if (doc.revision !== entry.revision) throw Error(t("Refresh and reopen the project"));
  info ??= libraryInfo(doc.content);
  const project = readProjectToml(doc.content);
  if (!info) {
    const when = new Date(entry.created || entry.modified || Date.now()).toISOString();
    const generated = projectInfo(project, null, when);
    generated.modified = new Date(entry.modified || Date.now()).toISOString();
    return generated;
  }
  const counts = new Map(project.trees.map((tree) => [tree.name, newickSummary(tree.newick).leaves]));
  return {
    ...info,
    trees: info.trees.map((tree, i) => ({
      ...tree,
      leaves: counts.get(tree.name) ?? newickSummary(project.trees[i]?.newick).leaves,
    })),
  };
}
export function stem(name) {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[\\/:\u0000-\u001f]/g, "_").replace(/^\.+/, "").trim();
  const encoder = new TextEncoder();
  let result = "", size = 0;
  for (const char of cleaned) {
    size += encoder.encode(char).length;
    if (size > 230) break;
    result += char;
  }
  return result || "Tree";
}
export function projectInfo(project, previous, date = new Date().toISOString()) {
  const datasets = project.datasets || [];
  const trees = project.trees.map((tree, i) => {
    const { nodes, leaves } = newickSummary(tree.newick);
    if (!nodes) throw Error(t("Invalid BBA project") + " · " + tree.name);
    return { name: tree.name, description: previous?.trees?.[i]?.description || "", leaves, nodes, branches: nodes - 1 };
  });
  return {
    version: 1,
    created: previous?.created || date,
    modified: date,
    trees,
    count: datasets.length,
    types: [...new Set(datasets.map((d) => d.type))],
  };
}
function inline(value) {
  if (Array.isArray(value)) return "[" + value.map(inline).join(", ") + "]";
  if (value && typeof value === "object")
    return (
      "{ " +
      Object.entries(value)
        .map(([k, v]) => k + " = " + inline(v))
        .join(", ") +
      " }"
    );
  return JSON.stringify(value);
}
export function archiveText(project, info, versions = []) {
  return archiveWithHistory(projectToToml(project), info, versions);
}
export function archiveWithHistory(body, info, versions) {
  const summary = versions.map(({ id, date, name }) => ({ id, date, name }));
  return (
    prefix + inline({ ...info, versions: summary }) + "\n" + versionLines(versions) + body
  );
}
export function importKind(file, hint) {
  if (/\.bba$/i.test(file.name)) return "bba";
  // Test project signatures before looking for individual dataset sections.
  if (
    hint === "project" ||
    /\.biloba$/i.test(file.name) ||
    hasBilobaNexusBlock(file.content) ||
    /^\s*\[trees\]\s*(?:#.*)?$/im.test(file.content)
  )
    throw Error(t("Use a gzip-compressed .bba project"));
  const format = inferImportFormat(file, hint);
  if (["toml", "biloba-nexus"].includes(format)) throw Error(t("Use a gzip-compressed .bba project"));
  return format;
}
// Finder may also send native upstream projects. Convert them to a new
// archive without changing the source, including a project's datasets.
export function finderKind(file) {
  if (/\.bba$/i.test(file.name)) return "bba";
  if (hasBilobaNexusBlock(file.content)) return "biloba-nexus";
  if (/^\s*\[trees\]\s*(?:#.*)?$/im.test(file.content)) return "toml";
  const format = inferImportFormat(file, "auto");
  if (format === "dataset") throw Error(t("No Newick tree found"));
  return format;
}
export function asProject(file, format) {
  if (format === "toml") return readProjectToml(file.content);
  if (format === "biloba-nexus") return readProjectNexus(file.content);
  if (format === "bba") return readProjectToml(unpackVersions(file.content).body);
  const tabs = convertTreeFileToTabs(file, format);
  const project = projectFromEditor(
    { activeTreeId: tabs[0]?.id, settings: createDefaultSettings(), datasets: [], legends: [], notes: "" },
    tabs,
  );
  if (project.trees.length === 1) project.trees[0].name = file.name.replace(/\.[^.]+$/, "");
  return project;
}

// A row identifies a tree in the current project. Saved versions are whole-project snapshots.
export function planTreeDeletion(entry, index, project, versions) {
  const info = entry.info;
  const target = info.trees[index];
  if (!target || project.trees.length !== info.trees.length ||
      project.trees.some((tree, i) => tree.name !== info.trees[i].name)) {
    throw Error(t("Refresh and reopen the project"));
  }
  if (project.trees.length === 1) return { trash: true };
  const keep = (_, i) => i !== index;
  const trees = project.trees.filter(keep);
  const active = project.activeTree;
  const activeTree = active > index ? active - 1 : Math.min(active, trees.length - 1);
  const next = { ...project, trees, activeTree };
  const meta = projectInfo(next, { ...info, trees: info.trees.filter(keep) });
  const body = projectToToml(next, { keepAllDatasetRows: true });
  return { trash: false, content: archiveWithHistory(body, meta, versions) };
}
