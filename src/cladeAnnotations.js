import { readNewick as readPhyloNewick } from "phylojs";

const textField = /\b(CladeName|node_text)\s*=\s*("(?:\\.|[^"\\])*")/g;

function parseMetadata(raw) {
  const nhx = raw.startsWith("&&NHX:");
  const body = raw.replace(nhx ? /^&&NHX:/ : /^&/, "");
  const annotation = {};
  const fields = body.match(nhx
    ? /(?:"(?:\\.|[^"\\])*"|'[^']*'|\{[^}]*\}|[^:])+/g
    : /(?:"(?:\\.|[^"\\])*"|'[^']*'|\{[^}]*\}|[^,])+/g) || [];
  for (const field of fields) {
    const separator = field.indexOf("=");
    if (separator < 1) continue;
    const key = field.slice(0, separator).trim();
    const value = field.slice(separator + 1).trim();
    annotation[key] = value.startsWith("{") && value.endsWith("}")
      ? value.slice(1, -1).split(/[:,]/) : value;
  }
  return annotation;
}

// PhyloJS splits BEAST values on commas and stops at the first closing bracket.
// Protect quoted text before parsing, then decode it separately from other metadata.
// Some tools write the support value of an internal node in square brackets after the branch
// length, "):0.05[100]". Move it to the node label ")100:0.05" so it reads like any other support.
const bracketSupport = /\)(\s*:\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*\[\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:\s*\/\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)?)\s*\]/gi;

export function readAnnotatedNewick(source) {
  const protectedSource = String(source).replace(bracketSupport, (_, length, support) => `)${support}${length}`).replace(textField, (_, key, quoted) =>
    `${key}=${quoted.replace(/\]/g, "\\u005d").replace(/\[/g, "\\u005b").replace(/\r/g, "\\r").replace(/\n/g, "\\n")}`);
  return readPhyloNewick(protectedSource, (raw) => {
    let text;
    let hasCladeName = false;
    const rest = raw.replace(textField, (_, key, quoted) => {
      if (key === "CladeName" || !hasCladeName) {
        try { text = JSON.parse(quoted); } catch { text = quoted.slice(1, -1); }
      }
      if (key === "CladeName") hasCladeName = true;
      return "";
    });
    const annotation = parseMetadata(rest);
    if (text !== undefined) annotation.CladeName = text;
    else if (annotation.CladeName === undefined && annotation.node_text !== undefined) annotation.CladeName = annotation.node_text;
    delete annotation.node_text;
    return annotation;
  });
}

export function writeNodeAnnotations(annotation = {}) {
  const { CladeName, node_text: legacyText, ...other } = annotation;
  const text = CladeName ?? legacyText;
  const fields = Object.entries(other).map(([key, value]) =>
    `${key}=${Array.isArray(value) ? `{${value.join(",")}}` : String(value)}`);
  const existing = fields.length ? `[&${fields.join(",")}]` : "";
  if (typeof text !== "string" || !text.trim()) return existing;
  const quoted = JSON.stringify(text).replace(/\[/g, "\\u005b").replace(/\]/g, "\\u005d");
  return existing ? `${existing.slice(0, -1)},CladeName=${quoted}]` : `[&CladeName=${quoted}]`;
}

export function normalizeCladeAnnotations(items = []) {
  if (!Array.isArray(items)) return [];
  const number = (value, fallback, min, max) => Number.isFinite(Number(value))
    ? Math.min(max, Math.max(min, Number(value))) : fallback;
  const triangleStyle = (item) => ({
    ...(/^#[\da-f]{6}$/i.test(item.triangleBorderColor || "") ? { triangleBorderColor: item.triangleBorderColor } : {}),
    ...(item.triangleBorderWidth != null && Number.isFinite(Number(item.triangleBorderWidth))
      ? { triangleBorderWidth: number(item.triangleBorderWidth, 1, 0, 100) } : {}),
    ...(/^#[\da-f]{6}$/i.test(item.triangleFillColor || "") ? { triangleFillColor: item.triangleFillColor } : {})
  });
  return items.filter((item) => item && typeof item.text === "string" && (item.text.trim() || Object.keys(triangleStyle(item)).length)).map((item) => ({
    nodeId: typeof item.nodeId === "string" ? item.nodeId : null,
    cladeKey: typeof item.cladeKey === "string" ? item.cladeKey : "",
    text: item.text,
    fontSize: number(item.fontSize, 14, 1, 200),
    color: /^#[\da-f]{6}$/i.test(item.color || "") ? item.color : "#333333",
    bold: item.bold === true,
    italic: item.italic === true,
    offsetX: number(item.offsetX, 12, -10000, 10000),
    offsetY: number(item.offsetY, 0, -10000, 10000),
    ...triangleStyle(item)
  }));
}

function cladeIndex(root) {
  const byId = new Map();
  const byKey = new Map();
  function visit(node) {
    node = node.collapsedSnapshot || node;
    const tips = node.children.length ? node.children.flatMap(visit) : [node.name ?? node.label ?? ""];
    const key = JSON.stringify([...tips].sort());
    if (node.children.length) {
      const id = typeof node.id === "number" ? `n-${node.id}` : node.id;
      byId.set(id, key);
      byKey.set(key, byKey.has(key) ? null : id);
    }
    return tips;
  }
  visit(root);
  return { byId, byKey };
}

export function cladeKeyForNode(node) {
  const source = node.collapsedSnapshot || node;
  return cladeIndex(source).byId.get(node.id) || "";
}

export function annotationsFromNewick(source) {
  if (!source) return [];
  const tree = readAnnotatedNewick(source);
  const index = cladeIndex(tree.root);
  const items = [];
  function visit(node) {
    if (node.children.length && typeof node.annotation.CladeName === "string") {
      const nodeId = `n-${node.id}`;
      items.push({ nodeId, cladeKey: index.byId.get(nodeId), text: node.annotation.CladeName });
    }
    node.children.forEach(visit);
  }
  visit(tree.root);
  return normalizeCladeAnnotations(items);
}

export function remapCladeAnnotations(items, previousSource, nextSource) {
  const before = cladeIndex(readAnnotatedNewick(previousSource).root);
  const after = cladeIndex(readAnnotatedNewick(nextSource).root);
  return normalizeCladeAnnotations(items).map((item) => {
    const cladeKey = item.cladeKey || before.byId.get(item.nodeId) || "";
    return { ...item, cladeKey, nodeId: after.byKey.get(cladeKey) || null };
  });
}

export function applyCladeAnnotations(tree, items) {
  function clear(node) {
    delete node.annotation.CladeName;
    node.children.forEach(clear);
  }
  clear(tree.root);
  normalizeCladeAnnotations(items).forEach((item) => {
    if (!item.nodeId) return;
    const node = tree.getNode(Number(item.nodeId.replace(/^n-/, "")));
    if (node?.children.length && item.text.trim()) node.annotation.CladeName = item.text;
  });
  return tree;
}
