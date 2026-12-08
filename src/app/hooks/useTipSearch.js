import { useEffect, useMemo, useState } from "react";
import { collectTipSearchOptions } from "../../model/tree.js";
import { noTipSearchMatches, tipSearchHighlight } from "../../model/tipSearch.js";
import { createValueStore } from "../../state/valueStore.js";
import { t } from "../../i18nCore.js";

const TIP_SEARCH_SETTLE_MS = 150;

// Searching leaf names and picking a result.
//
// The text in the search box and the leaves highlighted on the tree are kept in value stores, not
// app state: typing then re-renders only the search box (TipSearch), and a new set of matches only
// the canvas (TreeCanvasHost), instead of the whole app with its inspector panel on every key.
export function useTipSearch({ displayTree, effectiveLabelStyles, setStatus }) {
  const [tipSearchStore] = useState(() => createValueStore(""));
  const [tipSearchHighlightStore] = useState(() => createValueStore(noTipSearchMatches));

  const [selectedTipSearchId, setSelectedTipSearchId] = useState(null);

  const tipSearchOptions = useMemo(
    () => displayTree ? collectTipSearchOptions(displayTree, effectiveLabelStyles) : [],
    [displayTree, effectiveLabelStyles]
  );

  // All matching leaves are highlighted on the tree, once typing pauses, so the tree is not
  // repainted on every key. Clearing the box clears the highlight at once.
  useEffect(() => {
    let timer = null;
    const update = () => tipSearchHighlightStore.set(
      tipSearchHighlight(tipSearchOptions, tipSearchStore.get()).tipSearchLeafIds
    );
    update();
    const unsubscribe = tipSearchStore.subscribe(() => {
      clearTimeout(timer);
      if (tipSearchStore.get().trim()) timer = setTimeout(update, TIP_SEARCH_SETTLE_MS);
      else update();
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [tipSearchHighlightStore, tipSearchOptions, tipSearchStore]);

  const selectedTipSearch = tipSearchOptions.find((item) => item.id === selectedTipSearchId) || null;

  useEffect(() => {
    if (!selectedTipSearchId) return;
    if (!tipSearchOptions.some((item) => item.id === selectedTipSearchId)) setSelectedTipSearchId(null);
  }, [selectedTipSearchId, tipSearchOptions]);

  function chooseTipSearchResult(result) {
    setSelectedTipSearchId(result.id);
    tipSearchStore.set(result.label);
    setStatus(t("Selected leaf label {label}", { label: result.label }));
  }

  return {
    chooseTipSearchResult, selectedTipSearch, selectedTipSearchId, setSelectedTipSearchId,
    tipSearchHighlightStore, tipSearchOptions, tipSearchStore
  };
}
