import { createEditorHistoryReducer } from "./editorHistory.js";
import { normalizeBranchStyles, normalizeColoredRanges, normalizeLabelStyles, normalizeNodeStyles } from "../model/styles.js";
import { normalizeLegends } from "../model/legends.js";

export function resolveStateUpdate(update, current) {
  return typeof update === "function" ? update(current) : update;
}

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// Deep equality that stops at the first shared reference, so the parts an edit did not touch
// (tree text, datasets, other files) cost one `===` each. Sets compare by members, objects by
// keys whatever their order, and a key set to undefined equals a missing key.
export function sameValue(a, b) {
  if (a === b) return true;
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false;
    for (const item of a) if (!b.has(item)) return false;
    return true;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!(Array.isArray(a) && Array.isArray(b)) || a.length !== b.length) return false;
    for (let index = 0; index < a.length; index += 1) if (!sameValue(a[index], b[index])) return false;
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    for (const key in a) if (!sameValue(a[key], b[key])) return false;
    for (const key in b) if (!(key in a) && b[key] !== undefined) return false;
    return true;
  }
  return Number.isNaN(a) && Number.isNaN(b);
}

// Lists that count as unchanged when they only differ before normalizing (defaults filled in).
const normalizers = {
  coloredRanges: normalizeColoredRanges,
  branchStyles: normalizeBranchStyles,
  labelStyles: normalizeLabelStyles,
  nodeStyles: normalizeNodeStyles,
  legends: normalizeLegends
};

function sameField(key, a, b) {
  if (sameValue(a, b)) return true;
  if (key === "notes") return (a || "") === (b || "");
  const normalize = normalizers[key];
  return Boolean(normalize) && sameValue(normalize(a || []), normalize(b || []));
}

export function editorStateEqual(a, b) {
  for (const key in a) if (!sameField(key, a[key], b[key])) return false;
  for (const key in b) if (!(key in a) && !sameField(key, undefined, b[key])) return false;
  return true;
}

// The undo/redo reducer for the app's editor state.
export const editorHistoryReducer = createEditorHistoryReducer({ isEqual: editorStateEqual });
