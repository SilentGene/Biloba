import { t } from "../i18nCore.js";
export function contentWithoutByteOrderMark(content) {
  return String(content || "").replace(/^\uFEFF/, "");
}

export function datasetLines(content) {
  return contentWithoutByteOrderMark(content).split(/\r\n|\n|\r/);
}

export function splitDatasetRow(rawLine, sep = "\t") {
  const line = String(rawLine || "");
  if (sep === " " || sep === "\\s") return line.trim().split(/\s+/).map((cell) => cell.trim());
  return line.split(sep).map((cell) => cell.trim());
}

// The id column name is case-insensitive: id, ID and Id all work.
function isIdColumn(cell) {
  return String(cell).toLowerCase() === "id";
}

function hasIdColumn(cells) {
  return cells.some(isIdColumn);
}

function headerError(section, sawCommentedHeader) {
  return sawCommentedHeader
    ? t("The data of {section} must start with a header row containing an id column. Lines starting with # are ignored, so remove the # in front of the header row.", { section })
    : t("The data of {section} must start with a header row containing an id column", { section });
}

// Older Biloba versions wrote the header row as "#id ...". If a table has no plain header with an
// id column before its first data row, uncomment the first "#" line that has an id column.
export function upgradeLegacyTableHeader(text, sep = "\t") {
  const lines = String(text ?? "").split("\n");
  let legacyIndex = -1;
  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      if (legacyIndex < 0 && hasIdColumn(splitDatasetRow(line.slice(1), sep))) legacyIndex = index;
      continue;
    }
    if (hasIdColumn(splitDatasetRow(rawLine, sep))) return String(text ?? "");
    break;
  }
  if (legacyIndex < 0) return String(text ?? "");
  lines[legacyIndex] = lines[legacyIndex].replace(/^(\s*)#/, "$1");
  return lines.join("\n");
}

function unescapeTomlBasicString(value) {
  return value.replace(/\\(["\\tnr])/g, (_, char) => ({ t: "\t", n: "\n", r: "\r" })[char] ?? char);
}

// Upgrade every data = """ ... """ table in one dataset's TOML, using the sep of its section.
export function upgradeLegacyDatasetHeaders(datasetToml) {
  const text = String(datasetToml ?? "");
  return text.replace(/^([ \t]*data[ \t]*=[ \t]*""")([\s\S]*?)(""")/gm, (match, open, body, close, offset) => {
    const before = text.slice(0, offset);
    const sectionStart = Math.max(0, ...[...before.matchAll(/^[ \t]*\[\[?[^\]\n]+\]\]?[ \t]*$/gm)].map((header) => header.index));
    const sepMatch = before.slice(sectionStart).match(/^[ \t]*sep[ \t]*=[ \t]*(?:"((?:[^"\\\n]|\\.)*)"|'([^'\n]*)')/m);
    const rawSep = sepMatch ? (sepMatch[1] !== undefined ? unescapeTomlBasicString(sepMatch[1]) : sepMatch[2]) : "";
    const sep = rawSep || "\\s";
    return `${open}${upgradeLegacyTableHeader(body, sep)}${close}`;
  });
}

// The first non-empty line that does not start with # is the header; every # line is ignored.
// The returned header always names the id column "id", whatever its case in the file.
// lineNumber is 1-based within the data block, counting every line.
export function readDatasetTable(text, sep = "\t", { section = "the dataset" } = {}) {
  let header = null;
  let sawCommentedHeader = false;
  const records = [];
  for (const [offset, rawLine] of datasetLines(text).entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      if (!header && hasIdColumn(splitDatasetRow(line.slice(1), sep))) sawCommentedHeader = true;
      continue;
    }
    if (!header) {
      header = splitDatasetRow(rawLine, sep).filter(Boolean);
      const idIndex = header.findIndex(isIdColumn);
      if (idIndex < 0) throw new Error(headerError(section, sawCommentedHeader));
      header[idIndex] = "id";
      continue;
    }
    records.push({ lineNumber: offset + 1, sourceLine: rawLine, cells: splitDatasetRow(rawLine, sep) });
  }
  if (!header) throw new Error(headerError(section, sawCommentedHeader));
  return { header, records };
}
