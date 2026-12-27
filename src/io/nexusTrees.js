import { parseNewickTree } from "./newickText.js";

// The trees of a Nexus file. phylojs's reader is not used: it finds a TRANSLATE table only when it
// is the first line after #NEXUS, skips trees whose names are quoted or contain spaces, and keeps
// neither tree names nor [&R] / [&U] marks.

/**
 * @typedef {object} NexusTree
 * @property {string} name The name in the TREE command ('quoted' names unquoted).
 * @property {boolean | null} rooted true for [&R], false for [&U] or a UTREE command, else null.
 * @property {any} tree The tree as a phylojs Tree, tip numbers replaced by TRANSLATE names.
 */

/**
 * @param {string} content
 * @returns {NexusTree[]}
 */
export function readNexusTrees(content) {
  const trees = [];
  let inTrees = false;
  /** @type {Map<string, string>} */
  let translate = new Map();
  // The #NEXUS header has no ";" of its own, so it would start the first command.
  const text = String(content ?? "").replace(/^\uFEFF/, "").replace(/^\s*#nexus\b/i, "");
  for (const command of nexusCommands(text)) {
    const keyword = /^\s*(\w+)/.exec(withoutComments(command))?.[1]?.toLowerCase();
    if (keyword === "begin") {
      inTrees = /^\s*begin\s+trees\s*$/i.test(withoutComments(command));
      translate = new Map();
    } else if (keyword === "end" || keyword === "endblock") {
      inTrees = false;
    } else if (inTrees && keyword === "translate") {
      translate = readTranslate(command);
    } else if (inTrees && (keyword === "tree" || keyword === "utree")) {
      const match = /^\s*(?:\[[^\]]*\]\s*)*u?tree\s+(?:\*\s*)?('(?:[^']|'')*'|[^\s=]+)\s*=([\s\S]*)$/i.exec(command);
      if (!match) continue;
      const [, rawName, newickText] = match;
      // Comments before the tree text, e.g. "[&lnP=-123] [&R] (A,B)".
      const leading = /^(?:\s*\[[^\]]*\])*/.exec(newickText)[0];
      const mark = /\[&([RU])\]/i.exec(leading)?.[1]?.toUpperCase();
      const tree = parseNewickTree(`${newickText.trim()};`);
      if (translate.size) {
        tree.root.applyPreOrder((node) => {
          if (!node.children.length && node.label && translate.has(node.label)) node.label = translate.get(node.label);
        });
      }
      trees.push({
        name: unquoteNexusWord(rawName),
        rooted: mark ? mark === "R" : keyword === "utree" ? false : null,
        tree
      });
    }
  }
  return trees;
}

// "TRANSLATE 1 Homo_sapiens, 2 'Pan troglodytes', ..." as a map from the number to the name.
function readTranslate(command) {
  const body = withoutComments(command).replace(/^\s*translate\b/i, "");
  const map = new Map();
  for (const entry of splitOutsideQuotes(body, ",")) {
    const match = /^\s*('(?:[^']|'')*'|\S+)\s+([\s\S]*?)\s*$/.exec(entry);
    if (match) map.set(unquoteNexusWord(match[1]), unquoteNexusWord(match[2]));
  }
  return map;
}

function unquoteNexusWord(word) {
  const value = String(word ?? "").trim();
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'");
  if (value.length >= 2 && value.startsWith("\"") && value.endsWith("\"")) return value.slice(1, -1);
  return value;
}

function withoutComments(text) {
  let result = "";
  let quoted = false;
  let depth = 0;
  for (const char of text) {
    if (quoted) {
      if (char === "'") quoted = false;
      result += char;
    } else if (depth) {
      if (char === "[") depth += 1;
      else if (char === "]") depth -= 1;
    } else if (char === "[") {
      depth = 1;
    } else {
      if (char === "'") quoted = true;
      result += char;
    }
  }
  return result;
}

function splitOutsideQuotes(text, separator) {
  const parts = [];
  let start = 0;
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "'") quoted = !quoted;
    else if (char === separator && !quoted) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.filter((part) => part.trim());
}

/**
 * A Nexus file's text with its trees block replaced (a second one is removed; a file without one gets
 * it at the end). Every other block, such as an alignment, stays as it is.
 * @param {string} content
 * @param {string} treesBlock "begin trees; … end;"
 * @returns {string}
 */
export function replaceNexusTrees(content, treesBlock) {
  // The header has no ";" of its own: blanked, so that it is not read as part of the first command.
  const text = content.replace(/^\s*#nexus\b/i, (header) => " ".repeat(header.length));
  const blocks = [];
  let start = null;
  for (const span of nexusCommandSpans(text)) {
    const command = text.slice(...span);
    const keyword = /^\s*(\w+)/.exec(withoutComments(command))?.[1]?.toLowerCase();
    if (/^\s*begin\s+trees\s*$/i.test(withoutComments(command))) {
      // Comments before the block stay.
      start = span[0] + /^(?:\s|\[[^\]]*\])*/.exec(command)[0].length;
    } else if (start !== null && (keyword === "end" || keyword === "endblock")) {
      blocks.push([start, span[1] + 1]);
      start = null;
    }
  }
  if (start !== null) blocks.push([start, content.length]);
  if (!blocks.length) return `${content.trimEnd()}\n\n${treesBlock}\n`;
  let result = "";
  let end = 0;
  blocks.forEach(([from, to], index) => {
    result += content.slice(end, from) + (index ? "" : treesBlock);
    end = to;
  });
  return result + content.slice(end);
}

function nexusCommands(text) {
  return nexusCommandSpans(text).map((span) => text.slice(...span));
}

/**
 * Where a Nexus file's commands are: text up to each ";" outside quotes and [comments].
 * @param {string} text
 * @returns {[number, number][]}
 */
function nexusCommandSpans(text) {
  /** @type {[number, number][]} */
  const spans = [];
  let start = 0;
  let quoted = false;
  let commentDepth = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === "'") {
        if (text[index + 1] === "'") index += 1;
        else quoted = false;
      }
    } else if (commentDepth) {
      if (char === "[") commentDepth += 1;
      else if (char === "]") commentDepth -= 1;
    } else if (char === "'") {
      quoted = true;
    } else if (char === "[") {
      commentDepth = 1;
    } else if (char === ";") {
      spans.push([start, index]);
      start = index + 1;
    }
  }
  return spans;
}
