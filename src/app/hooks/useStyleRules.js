import { useEffect, useMemo, useState } from "react";
import {
  datasetsWithStyleRules,
  emptyLabelRule,
  isLabelRulesDataset,
  isSymbolRulesDataset,
  rulesFromRows,
  rulesToRows
} from "../../datasets/labelRules.js";
import { t } from "../../i18nCore.js";

// The parts of rule rows that matter, for telling whether applying changes anything.
function rowsKey(rows) {
  return JSON.stringify(rows.map(({ id, fontColor, fontStyle, fontSize, backgroundColor, shape, size, fillColor, borderColor, borderWidth }) => (
    [id, fontColor, fontStyle, fontSize, backgroundColor, shape, size, fillColor, borderColor, borderWidth]
  )));
}

// The Style rules window: rules edited as a draft (shown on the tree at once) and saved, as one
// undo step, into the Label style rules (leaf_label) and Symbol style rules (node) datasets.
export function useStyleRules({ activeFileId, datasets, setStatus, updateEditor }) {
  const [styleRules, setStyleRules] = useState(null);

  const styleRulesOpen = styleRules !== null;

  // The draft belongs to the file it was opened for.
  useEffect(() => {
    setStyleRules(null);
  }, [activeFileId]);

  // What the tree shows while the window is open: { labelRows, symbolRows }.
  const styleRulesDraft = useMemo(() => (styleRules ? rulesToRows(styleRules) : null), [styleRules]);

  function openStyleRules(initialText = "") {
    if (styleRulesOpen) return;
    const labelRows = datasets.find(isLabelRulesDataset)?.rows || [];
    const symbolRows = datasets.find(isSymbolRulesDataset)?.rows || [];
    const rules = rulesFromRows(labelRows, symbolRows);
    setStyleRules(rules.length ? rules : [emptyLabelRule(initialText)]);
  }

  function closeStyleRules() {
    setStyleRules(null);
  }

  function addStyleRule() {
    setStyleRules((rules) => [...(rules || []), emptyLabelRule()]);
  }

  function updateStyleRule(key, patch) {
    setStyleRules((rules) => rules?.map((rule) => {
      if (rule.key !== key) return rule;
      const next = { ...rule, ...patch };
      Object.keys(patch).forEach((field) => {
        if (patch[field] === undefined) delete next[field];
      });
      return next;
    }) ?? rules);
  }

  function removeStyleRule(key) {
    setStyleRules((rules) => rules?.filter((rule) => rule.key !== key) ?? rules);
  }

  function moveStyleRule(key, offset) {
    setStyleRules((rules) => {
      if (!rules) return rules;
      const from = rules.findIndex((rule) => rule.key === key);
      const to = from + offset;
      if (from < 0 || to < 0 || to >= rules.length) return rules;
      const next = [...rules];
      const [rule] = next.splice(from, 1);
      next.splice(to, 0, rule);
      return next;
    });
  }

  function applyStyleRules() {
    if (!styleRules) return;
    const rows = rulesToRows(styleRules);
    const labelDataset = datasets.find(isLabelRulesDataset);
    const symbolDataset = datasets.find(isSymbolRulesDataset);
    const changed = (dataset, nextRows) => (
      rowsKey(nextRows) !== rowsKey(dataset?.rows || []) || Boolean(dataset && !dataset.enabled && nextRows.length)
    );
    if (changed(labelDataset, rows.labelRows) || changed(symbolDataset, rows.symbolRows)) {
      updateEditor((present) => ({ ...present, datasets: datasetsWithStyleRules(present.datasets, rows) }));
      const count = styleRules.filter((rule) => rule.text).length;
      setStatus(rows.labelRows.length || rows.symbolRows.length ? t("Applied {value} style rules", { value: count }) : t("Removed the style rules"));
    }
    setStyleRules(null);
  }

  return {
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule, openStyleRules, removeStyleRule,
    styleRules, styleRulesDraft, styleRulesOpen, updateStyleRule
  };
}
