import { escapeRegExp } from "../utils/text.js";
import { t } from "../i18nCore.js";

// Replace the style for the same node, scope, kind and source; keep everything else.
export function upsertScopedStyle(items, style) {
  const sourceDatasetId = style.sourceDatasetId || "";
  return [
    ...items.filter((item) => !(
      item.nodeId === style.nodeId &&
      item.scope === style.scope &&
      (item.kind || "") === (style.kind || "") &&
      (item.sourceDatasetId || "") === sourceDatasetId
    )),
    { ...style, id: crypto.randomUUID() }
  ];
}

// Returns { pattern } or { error } for the find text (plain text unless regex is on).
export function buildReplacePattern({ find, regex }, replaceAll = false) {
  if (!find) return { error: t("Enter a label value to replace") };
  try {
    return { pattern: new RegExp(regex ? find : escapeRegExp(find), replaceAll ? "g" : "") };
  } catch (error) {
    return { error: t("Invalid regular expression: {message}", { message: error.message }) };
  }
}

export function replaceLabelText(label, pattern, replacement) {
  pattern.lastIndex = 0;
  return label.replace(pattern, replacement);
}

// Tip search options ({ id, label }) whose visible label the replacement would change.
export function matchingReplaceTargets(tipOptions, pattern, replacement) {
  return tipOptions.filter((item) => {
    pattern.lastIndex = 0;
    if (!pattern.test(item.label)) return false;
    return replaceLabelText(item.label, pattern, replacement) !== item.label;
  });
}

// Give each target a text override, keeping any other styling the user set on that tip.
export function applyTipLabelReplacements(labelStyles, targets, pattern, replacement) {
  const userTipStyles = new Map();
  labelStyles.forEach((style) => {
    if (style.nodeId && style.scope === "node" && (style.kind || "tip") === "tip" && !style.sourceDatasetId) {
      userTipStyles.set(style.nodeId, style);
    }
  });
  const styles = targets.map((target) => ({
    ...(userTipStyles.get(target.id) || {}),
    nodeId: target.id,
    scope: "node",
    kind: "tip",
    hasTextOverride: true,
    text: replaceLabelText(target.label, pattern, replacement)
  }));
  return styles.reduce((next, style) => upsertScopedStyle(next, style), labelStyles);
}

// The match after the one replaced last, wrapping around.
export function nextReplaceTarget(targets, cursorId) {
  const startIndex = Math.max(0, targets.findIndex((target) => target.id === cursorId) + 1);
  return targets[startIndex] || targets[0] || null;
}
