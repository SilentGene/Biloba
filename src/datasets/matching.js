import { collectLeaves, lcaForTips } from "../model/tree.js";
import { t } from "../i18nCore.js";

/**
 * The tip name patterns a dataset id can be, e.g. `CONTAINS==GCA` or `REGEX_I==^ref`. `_I` before
 * `==` ignores upper/lower case. Order matters only for display (the rules window lists them so).
 */
export const labelPatternOperators = ["CONTAINS", "NOT_CONTAINS", "STARTS_WITH", "ENDS_WITH", "EQUALS", "REGEX"];

const labelPatternSyntax = new RegExp(`^(${labelPatternOperators.join("|")})(_I)?==(.*)$`, "s");

/**
 * Reads a tip name pattern.
 * @param {unknown} token A dataset id.
 * @returns {null | { operator: string, ignoreCase: boolean, text: string, test?: (name: string) => boolean, error?: string }}
 *   null when the id is not a pattern; `error` (and no `test`) when a regular expression is invalid.
 */
export function parseLabelPattern(token) {
  const match = labelPatternSyntax.exec(String(token ?? ""));
  if (!match) return null;
  const [, operator, ignoreCaseMark, text] = match;
  const ignoreCase = Boolean(ignoreCaseMark);
  const pattern = { operator, ignoreCase, text };
  if (operator === "REGEX") {
    try {
      const regex = new RegExp(text, ignoreCase ? "i" : "");
      return { ...pattern, test: (name) => regex.test(name) };
    } catch (error) {
      return { ...pattern, error: t("Invalid regular expression: {message}", { message: error.message }) };
    }
  }
  const fold = (value) => (ignoreCase ? value.toLowerCase() : value);
  const needle = fold(text);
  const tests = {
    CONTAINS: (name) => fold(name).includes(needle),
    NOT_CONTAINS: (name) => !fold(name).includes(needle),
    STARTS_WITH: (name) => fold(name).startsWith(needle),
    ENDS_WITH: (name) => fold(name).endsWith(needle),
    EQUALS: (name) => fold(name) === needle
  };
  return { ...pattern, test: tests[operator] };
}

/**
 * Writes a tip name pattern as a dataset id.
 * @param {{ operator: string, ignoreCase?: boolean, text: string }} pattern
 */
export function labelPatternToken({ operator, ignoreCase = false, text }) {
  return `${operator}${ignoreCase ? "_I" : ""}==${text ?? ""}`;
}

/** Whether a tip name would be read as a pattern instead of as the name itself. */
export function looksLikeLabelPattern(name) {
  return labelPatternSyntax.test(String(name ?? ""));
}

/**
 * The tips a pattern id matches, by their original names (null when the id is not a pattern).
 * An empty pattern text or an invalid regular expression matches nothing.
 */
export function resolveDatasetLabelPattern(token, tipNodes) {
  const pattern = parseLabelPattern(token);
  if (!pattern) return null;
  if (!pattern.text || !pattern.test) return [];
  return tipNodes.filter((leaf) => pattern.test(String(leaf.name || leaf.id)));
}
export function resolveDatasetNodeTargets(row, indexes, tipNodes) {
  const token = String(row.id || row.tipNode || "");
  const node = indexes.nodeById.get(token);
  if (node) return [node];
  const labelPatternTargets = resolveDatasetLabelPattern(token, tipNodes);
  if (labelPatternTargets !== null) return labelPatternTargets;
  // Names may hold a "|" themselves (UniProt "sp|P69905|HBA_HUMAN"), so a whole name comes first.
  const leaf = indexes.tipLookup.get(token);
  if (leaf) return [leaf];
  if (token.includes("|")) {
    const parts = token.split("|").map((value) => value.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1]) return [];
    const leftLeaf = indexes.tipLookup.get(parts[0]);
    const rightLeaf = indexes.tipLookup.get(parts[1]);
    if (!leftLeaf || !rightLeaf) return [];
    const lca = lcaForTips(leftLeaf, rightLeaf, indexes.parentById);
    return lca ? [lca] : [];
  }
  return [];
}

export function resolveDatasetLeafTargets(row, indexes, tipNodes) {
  return resolveDatasetNodeTargets(row, indexes, tipNodes).flatMap((node) => (
    node.children.length ? collectLeaves(node) : [node]
  ));
}
