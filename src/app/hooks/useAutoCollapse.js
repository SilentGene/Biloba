import { useMemo, useState } from "react";
import { cladeDepths, collapseByDepth, collapseToCount } from "../../model/autoCollapse.js";
import { t } from "../../i18nCore.js";

// Three significant digits, for a suggested clade depth.
function roundDepth(value) {
  if (!(value > 0)) return 0;
  return Number(value.toPrecision(3));
}

// The toolbar's Collapse menu: collapse clades by evolutionary distance or down to a number of shown
// tips (model/autoCollapse.js), and expand every collapsed clade. Automatic collapsing replaces the
// clades collapsed in the active tree, as one undo step.
export function useAutoCollapse({ collapsedNodeIds, setCollapsedNodeIds, setOpenMenu, setStatus, tree }) {
  // null, "distance" or "count".
  const [collapseDialog, setCollapseDialog] = useState(null);
  const [collapseDraft, setCollapseDraft] = useState({ distance: 0, count: 50 });

  // Computed only while the dialog is open.
  const depths = useMemo(() => (collapseDialog && tree ? cladeDepths(tree) : null), [collapseDialog, tree]);

  const collapsePreview = useMemo(() => {
    if (!depths) return null;
    if (collapseDialog === "distance") {
      const distance = Number(collapseDraft.distance);
      return Number.isFinite(distance) && distance >= 0 ? collapseByDepth(depths, distance) : null;
    }
    const count = Math.round(Number(collapseDraft.count));
    return Number.isFinite(count) && count >= 1 ? collapseToCount(depths, count) : null;
  }, [collapseDialog, collapseDraft.count, collapseDraft.distance, depths]);

  function openCollapseDialog(mode) {
    setOpenMenu(null);
    if (!tree) {
      setStatus(t("Open a tree before collapsing"));
      return;
    }
    // Suggest values that show about 50 tips (or half the tips of a smaller tree).
    const all = cladeDepths(tree);
    const count = Math.max(1, Math.min(50, Math.ceil(all.tips / 2)));
    const suggested = collapseToCount(all, count);
    setCollapseDraft((value) => ({
      distance: mode === "distance" && !(value.distance > 0) ? roundDepth(suggested.maxDepth ?? 0) : value.distance,
      count: mode === "count" ? Math.min(value.count || count, Math.max(1, all.tips - 1)) : value.count
    }));
    setCollapseDialog(mode);
  }

  function applyAutoCollapse() {
    if (!collapsePreview) return;
    setCollapseDialog(null);
    setCollapsedNodeIds(collapsePreview.nodeIds);
    setStatus(t("Collapsed {count} clades; {shown} leaves and clades shown", {
      count: collapsePreview.nodeIds.size.toLocaleString(),
      shown: collapsePreview.shown.toLocaleString()
    }));
  }

  function expandAllClades() {
    setOpenMenu(null);
    if (!collapsedNodeIds.size) {
      setStatus(t("No collapsed clades to expand"));
      return;
    }
    const count = collapsedNodeIds.size;
    setCollapsedNodeIds(new Set());
    setStatus(t("Expanded {count} collapsed clades", { count: count.toLocaleString() }));
  }

  function selectCollapseAction(id) {
    if (id === "expand-all") expandAllClades();
    else openCollapseDialog(id);
  }

  return {
    applyAutoCollapse, collapseDialog, collapseDraft, collapsePreview, collapseTopological: Boolean(depths?.topological),
    collapseTips: depths?.tips ?? 0, selectCollapseAction, setCollapseDialog, setCollapseDraft
  };
}
