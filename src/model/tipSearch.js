// Leaves matching the leaf search, for highlighting them on the tree.

/**
 * More matches than this are counted but not highlighted: drawing a label highlighted takes
 * roughly 0.2-0.5 ms (most matches on a large tree are labels left out by sampling, drawn extra).
 */
export const TIP_SEARCH_HIGHLIGHT_LIMIT = 1000;

/** The empty set of matches (always the same object, so "no change" is cheap to detect). */
export const noTipSearchMatches = new Set();

/**
 * @param {{ id: string, searchText: string }[]} options From collectTipSearchOptions.
 * @param {string} search The text in the search box.
 * @returns {{ tipSearchLeafIds: Set<string>, tipSearchMatchCount: number }} The ids to highlight
 *   (empty when there are more than TIP_SEARCH_HIGHLIGHT_LIMIT matches) and how many leaves match.
 */
export function tipSearchHighlight(options, search) {
  const query = search.trim().toLowerCase();
  if (!query) return { tipSearchLeafIds: noTipSearchMatches, tipSearchMatchCount: 0 };
  const ids = [];
  for (const option of options) {
    if (option.searchText.includes(query)) ids.push(option.id);
  }
  return {
    tipSearchLeafIds: ids.length && ids.length <= TIP_SEARCH_HIGHLIGHT_LIMIT ? new Set(ids) : noTipSearchMatches,
    tipSearchMatchCount: ids.length
  };
}

/**
 * The first results for the search box's list, and how many leaves match in all.
 * @template {{ searchText: string }} T
 * @param {T[]} options From collectTipSearchOptions.
 * @param {string} search The text in the search box.
 * @param {number} [shown]
 * @returns {{ count: number, results: T[] }}
 */
export function tipSearchResults(options, search, shown = 10) {
  const query = search.trim().toLowerCase();
  if (!query) return { count: 0, results: [] };
  const results = [];
  let count = 0;
  for (const option of options) {
    if (!option.searchText.includes(query)) continue;
    count += 1;
    if (results.length < shown) results.push(option);
  }
  return { count, results };
}
