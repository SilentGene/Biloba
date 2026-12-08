import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Search, X } from "lucide-react";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";
import { TIP_SEARCH_HIGHLIGHT_LIMIT, tipSearchResults } from "../../model/tipSearch.js";

const RESULTS_MAX_WIDTH = 560;
const VIEWPORT_MARGIN = 12;

// Places the results list under the search box. It is fixed-positioned so it can
// grow wider than the sidebar (which clips overflow) to show long labels in full.
function useResultsPosition(anchorRef, open) {
  const [position, setPosition] = useState(null);
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }
    const update = () => {
      const box = anchorRef.current?.getBoundingClientRect();
      if (!box) return;
      setPosition({
        top: box.bottom + 4,
        left: box.left,
        minWidth: box.width,
        maxWidth: Math.max(box.width, Math.min(RESULTS_MAX_WIDTH, window.innerWidth - box.left - VIEWPORT_MARGIN))
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [anchorRef, open]);
  return position;
}

// Search box for leaf names, with its results list.
export function TipSearch() {
  const {
    chooseTipSearchResult,
    selectedTipSearch,
    selectedTipSearchId,
    setSelectedTipSearchId,
    tipSearchOptions,
    tipSearchStore
  } = useAppContext();
  const { t } = useLanguage();
  // The text is kept in a store so typing re-renders only this component (see useTipSearch).
  const tipSearch = useSyncExternalStore(tipSearchStore.subscribe, tipSearchStore.get);
  const setTipSearch = tipSearchStore.set;
  const { count: tipSearchMatchCount, results: tipSearchMatches } = useMemo(
    () => tipSearchResults(tipSearchOptions, tipSearch),
    [tipSearch, tipSearchOptions]
  );
  // Only touch app state when a leaf is selected; otherwise typing would re-render the whole app.
  const clearSelection = () => {
    if (selectedTipSearchId !== null) setSelectedTipSearchId(null);
  };
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const resultsOpen = tipSearchMatches.length > 0 && !selectedTipSearch;
  const resultsPosition = useResultsPosition(boxRef, resultsOpen);

  const clearSearch = () => {
    setTipSearch("");
    clearSelection();
    inputRef.current?.focus();
  };

  return (
    <div className="tip-search">
      <label ref={boxRef} className="search-box" htmlFor="leaf-label-search">
        <Search size={16} />
        <input
          ref={inputRef}
          id="leaf-label-search"
          value={tipSearch}
          placeholder={t("Search leaf names...")}
          autoComplete="off"
          onChange={(event) => {
            const value = event.target.value;
            setTipSearch(value);
            if (!value.trim() || value !== selectedTipSearch?.label) clearSelection();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && tipSearchMatches[0]) chooseTipSearchResult(tipSearchMatches[0]);
            if (event.key === "Escape") setTipSearch("");
          }}
        />
        {tipSearch && (
          <button
            type="button"
            className="search-box-clear"
            aria-label={t("Clear search")}
            title={t("Clear search")}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.preventDefault();
              clearSearch();
            }}
          >
            <X size={13} />
          </button>
        )}
      </label>
      {resultsOpen && resultsPosition && (
        <div className="tip-search-results" role="listbox" aria-label={t("Matching leaf labels")} style={resultsPosition}>
          <div className="tip-search-count">
            {tipSearchMatchCount > TIP_SEARCH_HIGHLIGHT_LIMIT
              ? t("{count} matching leaves, too many to highlight on the tree (at most {limit})", {
                count: tipSearchMatchCount.toLocaleString(),
                limit: TIP_SEARCH_HIGHLIGHT_LIMIT.toLocaleString()
              })
              : t("{count} matching leaves, highlighted on the tree", { count: tipSearchMatchCount.toLocaleString() })}
          </div>
          {tipSearchMatches.map((result) => (
            <button
              key={result.id}
              type="button"
              className={`tip-search-result ${selectedTipSearchId === result.id ? "active" : ""}`}
              onClick={() => chooseTipSearchResult(result)}
            >
              <span>{result.label}</span>
              {result.originalLabel !== result.label && <small>{result.originalLabel}</small>}
            </button>
          ))}
        </div>
      )}
      {selectedTipSearch && (
        <div className="tip-search-selected">
          <span>{selectedTipSearch.label}</span>
          <button
            type="button"
            aria-label={t("Clear selected leaf label")}
            title={t("Clear selected leaf label")}
            onClick={() => {
              clearSelection();
              setTipSearch("");
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
