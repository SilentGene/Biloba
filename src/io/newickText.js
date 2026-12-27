import { Node, Tree } from "phylojs";
import { t } from "../i18nCore.js";

// Reading and writing Newick text. The trees are phylojs Tree / Node objects, numbered in the
// order phylojs numbers them (a tip when it is read, an internal node at its ")"), so node ids
// ("n-<id>") are the same as before; phylojs still does rerooting, ladderising and the other formats.
//
// Read, for every node:
//   label        bare (spaces inside kept), 'single quoted' ('' is a quote) or "double quoted"
//   :length      branch length
//   [&k=v,...]   BEAST / MrBayes / FigTree attributes; values may be "quoted" or {lists}
//   [&&NHX:k=v]  NHX attributes; name= becomes the label of an unlabelled node, B= the support
//   [90] [80/95] a support value (after the branch length; ClustalW)
// Several [...] on one node are merged; other comments are skipped.
//
// Written (writeNewickTree): every internal node's support goes in its label when no internal
// node of the tree has a name, ")90:0.1"; otherwise names are labels and support values are
// attributes, ")INT1[&support=90]:0.1". Labels are quoted only when they have to be.

const numberText = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?";
const supportPattern = new RegExp(`^\\s*${numberText}(?:\\s*/\\s*${numberText})?\\s*$`, "i");
// The mark at the end of an unquoted label: a network node (#H1, #LGT1, #R1) or a branch mark (#1).
// On a tip a bare number needs a space before it ("Human #1"), because names such as clone#3 are common.
const nodeMarkPattern = /^(.*?)\s*#((?:H|LGT|R)?\d+)$/;
const tipMarkPattern = /^(.*?)(?:\s*#((?:H|LGT|R)\d+)|\s+#(\d+))$/;

/** True for a support value: a number, or two numbers such as IQ-TREE's "76.5/88". */
export function isSupportText(value) {
  return typeof value === "string" && supportPattern.test(value);
}

/**
 * Parse one Newick tree.
 * @param {string} source
 * @returns {Tree}
 */
export function parseNewickTree(source) {
  const text = String(source ?? "");
  const length = text.length;
  /** @type {Node[]} */
  const nodes = [];
  /** @type {number[]} -1 marks a "(" */
  const stack = [];
  let index = 0;
  while (index < length) {
    const char = text[index];
    if (char <= " " || char === ",") {
      index += 1;
    } else if (char === ";") {
      break;
    } else if (char === "[") {
      // A comment that belongs to no node, such as a leading [&R].
      index = readComment(text, index).end;
    } else if (char === "(") {
      stack.push(-1);
      index += 1;
    } else if (char === ")") {
      let open = stack.length - 1;
      while (open >= 0 && stack[open] >= 0) open -= 1;
      if (open < 0) throw new Error(t("Unmatched closing parenthesis in Newick string"));
      const node = new Node(nodes.length);
      nodes.push(node);
      for (let child = open + 1; child < stack.length; child += 1) {
        const childNode = nodes[stack[child]];
        childNode.parent = node;
        node.children.push(childNode);
      }
      stack.length = open;
      stack.push(node.id);
      index = readNodeText(text, index + 1, node);
    } else {
      const node = new Node(nodes.length);
      nodes.push(node);
      stack.push(node.id);
      index = readNodeText(text, index, node);
    }
  }
  if (!nodes.length) throw new Error(t("No tree found in the Newick string"));
  if (stack.includes(-1)) throw new Error(t("Unclosed parenthesis in Newick string"));
  if (stack.length > 1) throw new Error(t("Several unconnected trees found in the Newick string"));
  return new Tree(nodes[nodes.length - 1]);
}

// The label, branch length and comments of one node; returns where they end.
function readNodeText(text, start, node) {
  const length = text.length;
  let label = "";
  let quotedEnd = 0;
  let lengthText = null;
  let index = start;
  while (index < length) {
    const char = text[index];
    if (char === "," || char === ")" || char === "(" || char === ";") break;
    if (char === "[") {
      const comment = readComment(text, index);
      addComment(node, comment.body);
      index = comment.end;
    } else if (char === ":") {
      let end = index + 1;
      while (end < length && text[end] <= " ") end += 1;
      const begin = end;
      while (end < length && !",);[ \t\r\n".includes(text[end])) end += 1;
      lengthText = text.slice(begin, end);
      index = end;
    } else if (lengthText !== null) {
      index += 1;
    } else if (char === "'" || char === "\"") {
      const value = readQuoted(text, index);
      label += value.text;
      quotedEnd = label.length;
      index = value.end;
    } else {
      label += char <= " " ? " " : char;
      index += 1;
    }
  }
  const mark = label.includes("#", quotedEnd)
    ? (node.children.length ? nodeMarkPattern : tipMarkPattern).exec(label.slice(quotedEnd).trimEnd())
    : null;
  if (mark) {
    // Kept as written, "H1" or "1": phylojs only compares and copies it.
    /** @type {any} */ (node).hybridID = mark[2] ?? mark[3];
    label = label.slice(0, quotedEnd) + mark[1];
  }
  label = label.trim();
  if (label) node.label = label;
  if (lengthText !== null) {
    const value = Number.parseFloat(lengthText);
    if (Number.isFinite(value)) node.branchLength = value;
  }
  // NHX names an internal node with name= and gives its support with B=.
  if (node.label === undefined && typeof node.annotation.name === "string" && node.annotation.name) {
    node.label = node.annotation.name;
    delete node.annotation.name;
  }
  return index;
}

function readQuoted(text, start) {
  const quote = text[start];
  let value = "";
  let index = start + 1;
  while (index < text.length) {
    if (text[index] === quote) {
      if (text[index + 1] === quote) {
        value += quote;
        index += 2;
        continue;
      }
      return { text: value, end: index + 1 };
    }
    value += text[index];
    index += 1;
  }
  throw new Error(t("A quoted label in the Newick string is never closed"));
}

// A [comment], skipping "]" inside quoted values. body is the text between the brackets.
function readComment(text, start) {
  let quote = "";
  for (let index = start + 1; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\" && quote === "\"") index += 1;
      else if (char === quote) quote = "";
    } else if (char === "\"" || char === "'") {
      quote = char;
    } else if (char === "]") {
      return { body: text.slice(start + 1, index), end: index + 1 };
    }
  }
  throw new Error(t("A [comment] in the Newick string is never closed"));
}

function addComment(node, body) {
  const trimmed = body.trim();
  if (isSupportText(trimmed)) {
    node.annotation.support = trimmed.replace(/\s+/g, "");
    return;
  }
  if (trimmed.startsWith("&&NHX:")) {
    const fields = attributeFields(trimmed.slice(6), ":");
    if ("B" in fields && !("support" in fields)) {
      fields.support = fields.B;
      delete fields.B;
    }
    Object.assign(node.annotation, fields);
  } else if (trimmed.startsWith("&")) {
    Object.assign(node.annotation, attributeFields(trimmed.slice(1), ","));
  }
}

// key=value pairs split at separators outside quotes and {lists}.
/** @returns {Record<string, any>} */
function attributeFields(body, separator) {
  /** @type {Record<string, any>} */
  const fields = {};
  for (const part of splitOutside(body, separator)) {
    const equals = part.indexOf("=");
    if (equals < 1) continue;
    const key = part.slice(0, equals).trim();
    if (key) fields[key] = attributeValue(part.slice(equals + 1).trim());
  }
  return fields;
}

function splitOutside(text, separator) {
  const parts = [];
  let quote = "";
  let depth = 0;
  let begin = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\" && quote === "\"") index += 1;
      else if (char === quote) quote = "";
    } else if (char === "\"" || char === "'") {
      quote = char;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth = Math.max(0, depth - 1);
    } else if (char === separator && depth === 0) {
      parts.push(text.slice(begin, index));
      begin = index + 1;
    }
  }
  parts.push(text.slice(begin));
  return parts;
}

function attributeValue(raw) {
  if (raw.startsWith("{") && raw.endsWith("}")) {
    const inner = raw.slice(1, -1);
    const separator = splitOutside(inner, ",").length > 1 ? "," : ":";
    return splitOutside(inner, separator).map((item) => unquote(item.trim()));
  }
  return unquote(raw);
}

function unquote(value) {
  if (value.length >= 2 && value.startsWith("\"") && value.endsWith("\"")) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'");
  return value;
}

/**
 * The support value of an internal node: its support attribute, else a numeric label.
 * @param {any} node A phylojs node.
 * @returns {string | undefined}
 */
export function nodeSupport(node) {
  if (!node.children?.length) return undefined;
  const support = node.annotation?.support;
  if (support !== undefined && support !== null && String(support) !== "") return String(support);
  return isSupportText(node.label) ? node.label.trim() : undefined;
}

/**
 * The support value shown for an internal node: as nodeSupport, else a Bayesian posterior
 * probability (BEAST's posterior, MrBayes's prob). Only for showing: the Newick writer uses
 * nodeSupport, so saving does not turn a posterior attribute into a label.
 * @param {any} node A phylojs node.
 * @returns {string | undefined}
 */
export function displaySupport(node) {
  const support = nodeSupport(node);
  if (support !== undefined || !node.children?.length) return support;
  for (const key of ["posterior", "prob"]) {
    const value = node.annotation?.[key];
    if (typeof value === "string" && isSupportText(value)) return value.trim();
  }
  return undefined;
}

/**
 * The name of a node: its label, unless that label is an internal node's support value.
 * @param {any} node A phylojs node.
 * @returns {string}
 */
export function nodeName(node) {
  const label = typeof node.label === "string" ? node.label : "";
  if (!label || !node.children?.length) return label;
  const hasSupportAttribute = node.annotation?.support !== undefined && String(node.annotation.support) !== "";
  return !hasSupportAttribute && isSupportText(label) ? "" : label;
}

/**
 * A Newick label, quoted with '...' only when it has to be.
 * @param {string} label
 */
export function newickLabel(label) {
  const text = String(label);
  if (text && !/[\s()[\]':;,"]/.test(text) && !nodeMarkPattern.test(text)) return text;
  return `'${text.replace(/'/g, "''")}'`;
}

function attributeText(value) {
  if (Array.isArray(value)) return `{${value.map(attributeText).join(",")}}`;
  const text = String(value ?? "");
  return text && /^[^\s,=[\]{}"':;()]+$/.test(text) ? text : JSON.stringify(text);
}

function attributesText(fields) {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined && value !== null);
  return entries.length ? `[&${entries.map(([key, value]) => `${key}=${attributeText(value)}`).join(",")}]` : "";
}

function hasInternalNames(root) {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (!node.children.length) continue;
    if (nodeName(node)) return true;
    for (const child of node.children) pending.push(child);
  }
  return false;
}

/**
 * Write a tree as Newick text ending in ";".
 * @param {Tree} tree
 * @returns {string}
 */
export function writeNewickTree(tree) {
  const named = hasInternalNames(tree.root);
  const nodeText = (node) => {
    const { support: supportAttribute, ...attributes } = node.annotation || {};
    let label = "";
    let fields = attributes;
    if (!node.children.length) {
      label = typeof node.label === "string" ? node.label : "";
      if (supportAttribute !== undefined) fields = { ...attributes, support: supportAttribute };
    } else {
      const support = nodeSupport(node);
      if (named) {
        label = nodeName(node);
        if (support !== undefined) fields = { support, ...attributes };
      } else {
        label = support ?? "";
      }
    }
    let text = label ? newickLabel(label) : "";
    if (node.hybridID !== undefined) {
      const bareNumber = /^\d/.test(String(node.hybridID));
      text += `${bareNumber && !node.children.length ? " " : ""}#${node.hybridID}`;
    }
    text += attributesText(fields);
    if (Number.isFinite(node.branchLength)) text += `:${node.branchLength}`;
    return text;
  };

  // Iterative, so deep (ladder-like) trees do not overflow the stack.
  let out = "";
  const frames = [{ node: tree.root, next: 0 }];
  while (frames.length) {
    const frame = frames[frames.length - 1];
    const { children } = frame.node;
    if (frame.next < children.length) {
      out += frame.next === 0 ? "(" : ",";
      frames.push({ node: children[frame.next], next: 0 });
      frame.next += 1;
      continue;
    }
    if (children.length) out += ")";
    out += nodeText(frame.node);
    frames.pop();
  }
  return `${out};`;
}
