// The Library window's search (app/layout/LibraryView.jsx): every file of Recent and of the
// collections, found by name and, for a TOML project, by its notes (io/projectFile.js
// readProjectNotes). Pure functions; the hook reads the notes.

import { filePathKey } from "./library.js";

// Projects are the files whose notes are searched.
export function isProjectPath(path) {
  return /\.toml$/i.test(String(path || ""));
}

// The words of a query, in lower case; a file must contain every one.
export function searchTerms(query) {
  return String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
}

// Each file of Recent and the collections once, the one opened or added last first.
export function libraryFiles(recentFiles, library) {
  const byKey = new Map();
  const all = [...(recentFiles || []), ...(library?.collections || []).flatMap((collection) => collection.files)];
  for (const file of all) {
    const key = filePathKey(file.path);
    const seen = byKey.get(key);
    if (!seen) byKey.set(key, file);
    else if (fileTime(file) > fileTime(seen)) byKey.set(key, { ...seen, ...file });
  }
  return [...byKey.values()].sort((a, b) => fileTime(b) - fileTime(a));
}

function fileTime(file) {
  const time = Date.parse(file.openedAt || file.addedAt || "");
  return Number.isFinite(time) ? time : 0;
}

/**
 * The files that contain every term of the query, in their name (or the given label, such as an
 * example's title) or their notes; those found by name first.
 * @param {Array<{ path: string, name: string }>} files
 * @param {string} query
 * @param {{ notes?: Map<string, string>, label?: (file: any) => string }} [options]
 *   notes by filePathKey of the path.
 * @returns {Array<{ file: any, inName: boolean, snippet: string }>}
 */
export function searchLibrary(files, query, { notes = new Map(), label = (file) => file.name } = {}) {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const found = [];
  for (const file of files) {
    const name = String(label(file) || file.name || "").toLowerCase();
    const text = notes.get(filePathKey(file.path)) || "";
    const lowerText = text.toLowerCase();
    if (!terms.every((term) => name.includes(term) || lowerText.includes(term))) continue;
    const inName = terms.every((term) => name.includes(term));
    const notesTerms = terms.filter((term) => lowerText.includes(term));
    found.push({ file, inName, snippet: notesTerms.length ? notesSnippet(text, notesTerms) : "" });
  }
  return [...found.filter((item) => item.inName), ...found.filter((item) => !item.inName)];
}

/**
 * The words of the notes around the first term found, on one line.
 * @param {string} notes
 * @param {string[]} terms
 * @returns {string}
 */
export function notesSnippet(notes, terms, { before = 30, after = 90 } = {}) {
  const text = String(notes || "").replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  const indexes = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
  if (!indexes.length) return "";
  const first = Math.min(...indexes);
  let start = Math.max(0, first - before);
  let end = Math.min(text.length, first + after);
  // Start and end at a space where one is near, so words are not cut.
  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space >= 0 && space < first) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > first) end = space;
  }
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/**
 * The text cut into the parts that match a term and the parts between, for highlighting.
 * @param {string} text
 * @param {string[]} terms
 * @returns {Array<{ text: string, match: boolean }>}
 */
export function highlightParts(text, terms) {
  const value = String(text || "");
  const lower = value.toLowerCase();
  // Lower case can change the length of a few letters; then nothing is highlighted.
  if (!terms.length || lower.length !== value.length) return [{ text: value, match: false }];
  const marked = new Array(value.length).fill(false);
  for (const term of terms) {
    for (let index = lower.indexOf(term); index >= 0; index = lower.indexOf(term, index + term.length)) {
      marked.fill(true, index, index + term.length);
    }
  }
  const parts = [];
  for (let index = 0; index < value.length; index += 1) {
    const last = parts[parts.length - 1];
    if (last && last.match === marked[index]) last.text += value[index];
    else parts.push({ text: value[index], match: marked[index] });
  }
  return parts.length ? parts : [{ text: "", match: false }];
}
