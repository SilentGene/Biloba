import { annotationsFromNewick, applyCladeAnnotations } from "../cladeAnnotations.js";
import { nodeSupport, parseNewickTree as readNewick, writeNewickTree } from "./newickText.js";
import { replaceNexusTrees } from "./nexusTrees.js";
import { t } from "../i18nCore.js";
import { plainLabelText } from "../model/labelMarkup.js";

export function quoteNexusName(value) {
  const name = String(value || "Biloba_tree").trim() || "Biloba_tree";
  return `'${name.replace(/'/g, "''")}'`;
}

// Every tree of a file in one Nexus trees block (also used for a single tree), each marked
// [&R] or [&U] as its tab is rooted or not (rooted when not given). With the text of the file that
// is written over, only its trees are replaced and its other blocks (an alignment, …) kept.
export function writeMultiTreeNexus(namedTrees, original = null) {
  const lines = namedTrees.map(({ name, phyloTree, rooted }) => {
    const newickText = writeNewickTree(phyloTree).replace(/;$/, "");
    return `\ttree ${quoteNexusName(name)} = [&${rooted === false ? "U" : "R"}] ${newickText};`;
  });
  const block = `begin trees;\n${lines.join("\n")}\nend;`;
  return /^\s*#nexus\b/i.test(original || "") ? replaceNexusTrees(original, block) : `#NEXUS\n\n${block}`;
}

/**
 * Newick text for a tree file, starting with [&R] / [&U] only when reading the text back would
 * otherwise guess wrong (a root with two children is read as rooted, any other as unrooted).
 * @param {any} phyloTree
 * @param {boolean} rooted
 */
export function writeNewickWithRooting(phyloTree, rooted) {
  const text = writeNewickTree(phyloTree);
  const guessed = phyloTree.root.children.length === 2;
  return guessed === Boolean(rooted) ? text : `[&${rooted ? "R" : "U"}] ${text}`;
}

export function ensureNewickTerminator(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) throw new Error(t("There is no tree to save"));
  return trimmed.endsWith(";") ? trimmed : `${trimmed};`;
}

export function xmlEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function treeWithSaveableEdits(source, labelStyles = [], rotatedNodeIds = new Set(), cladeAnnotations = annotationsFromNewick(source)) {
  const phyloTree = applyCladeAnnotations(readNewick(String(source || "").trim()), cladeAnnotations);
  const descendantNodes = (node) => [node, ...node.children.flatMap(descendantNodes)];

  labelStyles.forEach((style) => {
    const hasTextOverride = style?.hasTextOverride === true || (
      style?.hasTextOverride === undefined && typeof style?.text === "string" && style.text.trim() !== ""
    );
    if (!hasTextOverride || typeof style.text !== "string") return;
    const nodeId = Number(String(style.nodeId || "").replace(/^n-/, ""));
    if (!Number.isFinite(nodeId)) return;
    const target = phyloTree.getNode(nodeId);
    if (!target) return;
    const candidates = style.scope === "clade" ? descendantNodes(target) : [target];
    candidates.forEach((node) => {
      const matchesKind = style.kind === "branch" ? node.children.length > 0 : node.children.length === 0;
      if (matchesKind) node.label = plainLabelText(style.text);
    });
  });

  rotatedNodeIds.forEach((value) => {
    const nodeId = Number(String(value).replace(/^n-/, ""));
    if (!Number.isFinite(nodeId)) return;
    const target = phyloTree.getNode(nodeId);
    if (target?.children?.length > 1) target.children.reverse();
  });
  return phyloTree;
}

// phyloXML asks for the `rooted` mark; without it a rooted tree whose root has three children would
// be read back as unrooted.
export function treeToPhyloXml(phyloTree, { name: treeName = "", rooted = true } = {}) {
  const cladeXml = (node, indent = "    ") => {
    const children = [];
    const support = nodeSupport(node);
    // A confidence is one number, so support such as "76.5/88" is kept as the clade's name if it has none.
    const isPair = support !== undefined && !Number.isFinite(Number(support));
    const name = node.label !== undefined && node.label !== support ? node.label : isPair ? support : undefined;
    if (name !== undefined) children.push(`${indent}  <name>${xmlEscape(name)}</name>`);
    if (Number.isFinite(node.branchLength)) children.push(`${indent}  <branch_length>${node.branchLength}</branch_length>`);
    if (support !== undefined && name !== support) children.push(`${indent}  <confidence type="support">${support}</confidence>`);
    // Other confidence values, as phylojs names them when it reads phyloXML.
    Object.entries(node.annotation || {}).forEach(([key, value]) => {
      if (!key.startsWith("confidence_")) return;
      children.push(`${indent}  <confidence type="${xmlEscape(key.slice("confidence_".length))}">${xmlEscape(value)}</confidence>`);
    });
    node.children.forEach((child) => children.push(cladeXml(child, `${indent}  `)));
    return `${indent}<clade>\n${children.join("\n")}\n${indent}</clade>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<phyloxml xmlns="http://www.phyloxml.org">\n  <phylogeny rooted="${rooted}">\n${treeName ? `    <name>${xmlEscape(treeName)}</name>\n` : ""}${cladeXml(phyloTree.root)}\n  </phylogeny>\n</phyloxml>\n`;
}

export function treeToNeXml(phyloTree) {
  const nodes = [];
  const edges = [];
  const walk = (node, parent = null) => {
    const id = `n${node.id}`;
    const label = node.label ?? nodeSupport(node);
    nodes.push(`      <node id="${id}"${parent ? "" : ' root="true"'}${label === undefined ? "" : ` label="${xmlEscape(label)}"`}/>`);
    if (parent) {
      const length = Number.isFinite(node.branchLength) ? ` length="${node.branchLength}"` : "";
      edges.push(`      <edge id="e${edges.length}" source="n${parent.id}" target="${id}"${length}/>`);
    }
    node.children.forEach((child) => walk(child, node));
  };
  walk(phyloTree.root);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<nex:nexml xmlns="http://www.nexml.org/2009" xmlns:nex="http://www.nexml.org/2009" version="0.9">\n  <trees id="trees1">\n    <tree id="tree1">\n${nodes.join("\n")}\n${edges.join("\n")}\n    </tree>\n  </trees>\n</nex:nexml>\n`;
}

export function treeToPhyJson(phyloTree) {
  const taxa = [];
  const root = (node) => {
    const value = { id: `n${node.id}` };
    const label = node.label ?? nodeSupport(node);
    if (label !== undefined) {
      value.taxon = `t${node.id}`;
      taxa.push({ id: value.taxon, name: label });
    }
    if (Number.isFinite(node.branchLength)) value.branch_length = node.branchLength;
    if (node.children.length) value.children = node.children.map(root);
    return value;
  };
  const treeRoot = root(phyloTree.root);
  return `${JSON.stringify({ taxa, trees: [{ id: "tree1", root: treeRoot }] }, null, 2)}\n`;
}

/**
 * The text of a tree in one of the formats that are written anew from the tree alone.
 * @param {string} format phyloxml, nexml or phyjson.
 * @param {any} phyloTree
 * @param {{ name: string, rooted?: boolean }} tab
 */
export function writeTreeDocument(format, phyloTree, { name, rooted }) {
  if (format === "phyloxml") return treeToPhyloXml(phyloTree, { name, rooted: rooted === true });
  return format === "nexml" ? treeToNeXml(phyloTree) : treeToPhyJson(phyloTree);
}
