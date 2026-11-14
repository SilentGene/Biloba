import { useEffect, useRef, useState } from "react";
import { buildReplacePattern, matchingReplaceTargets, nextReplaceTarget, replaceLabelText } from "../../model/labelReplace.js";
import { isManualLeafLabelDataset, leafLabelTextRow, manualLeafLabelRowForTip, withManualLeafLabelEdits } from "../../datasets/manual.js";
import { collectLeaves } from "../../model/tree.js";

// The find-and-replace popover for leaf labels.
export function useReplaceLabels({ openMenu, setOpenMenu, setStatus, settings, tipSearchOptions, tree, updateEditor }) {
  const [replaceDraft, setReplaceDraft] = useState({ find: "", replacement: "", regex: false });

  const [replaceCursorId, setReplaceCursorId] = useState(null);

  const [isReplacePopoverClosing, setReplacePopoverClosing] = useState(false);

  const replacePopoverTimerRef = useRef(null);

  const replacePopoverVisible = openMenu === "replace" || isReplacePopoverClosing;

  useEffect(() => () => {
    if (replacePopoverTimerRef.current) {
      window.clearTimeout(replacePopoverTimerRef.current);
      replacePopoverTimerRef.current = null;
    }
  }, []);

  function openReplacePopover() {
    if (replacePopoverTimerRef.current) {
      window.clearTimeout(replacePopoverTimerRef.current);
      replacePopoverTimerRef.current = null;
    }
    setReplacePopoverClosing(false);
    setOpenMenu("replace");
  }

  function closeReplacePopover() {
    if (replacePopoverTimerRef.current) {
      window.clearTimeout(replacePopoverTimerRef.current);
    }
    setReplacePopoverClosing(true);
    setOpenMenu(null);
    replacePopoverTimerRef.current = window.setTimeout(() => {
      setReplacePopoverClosing(false);
      replacePopoverTimerRef.current = null;
    }, 220);
  }

  function toggleReplacePopover() {
    if (openMenu === "replace") {
      closeReplacePopover();
      return;
    }
    openReplacePopover();
  }

  useEffect(() => {
    const closeMenu = (event) => {
      if (event.target.closest?.(".dropdown-tool, .replace-popover, .preferences-menu-wrap")) return;
      if (openMenu === "replace") {
        closeReplacePopover();
        return;
      }
      setOpenMenu(null);
    };
    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside App
  }, [openMenu]);

  function replacePatternOrStatus(replaceAll) {
    const { pattern, error } = buildReplacePattern(replaceDraft, replaceAll);
    if (error) setStatus(error);
    return pattern || null;
  }

  // The replaced labels become rows of the "Manual leaf labels" dataset.
  function replaceInManualDataset(targets, pattern) {
    const leafById = new Map(collectLeaves(tree).map((leaf) => [leaf.id, leaf]));
    updateEditor((present) => {
      const manual = present.datasets.find(isManualLeafLabelDataset);
      const edits = targets.flatMap((target) => {
        const node = leafById.get(target.id);
        if (!node) return [];
        const text = replaceLabelText(target.label, pattern, replaceDraft.replacement);
        return [{ node, row: leafLabelTextRow(node, manualLeafLabelRowForTip(manual, node), text) }];
      });
      return withManualLeafLabelEdits(present, edits, { tree, settings });
    });
  }

  function replaceNextTipLabel() {
    const pattern = replacePatternOrStatus(false);
    if (!pattern) return;
    const targets = matchingReplaceTargets(tipSearchOptions, pattern, replaceDraft.replacement);
    if (!targets.length) {
      setStatus("No matching leaf labels to replace");
      setReplaceCursorId(null);
      return;
    }
    const target = nextReplaceTarget(targets, replaceCursorId);
    replaceInManualDataset([target], pattern);
    setReplaceCursorId(target.id);
    setStatus(`Replaced leaf label ${target.label}`);
  }

  function replaceAllTipLabels() {
    const pattern = replacePatternOrStatus(true);
    if (!pattern) return;
    const targets = matchingReplaceTargets(tipSearchOptions, pattern, replaceDraft.replacement);
    if (targets.length) {
      replaceInManualDataset(targets, pattern);
    }
    setReplaceCursorId(null);
    setStatus(targets.length ? `Replaced ${targets.length} leaf labels` : "No matching leaf labels to replace");
  }

  return {
    closeReplacePopover, isReplacePopoverClosing, replaceAllTipLabels, replaceDraft,
    replaceNextTipLabel, replacePopoverVisible, setReplaceCursorId, setReplaceDraft,
    toggleReplacePopover
  };
}
