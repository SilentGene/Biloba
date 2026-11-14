import test from "node:test";
import assert from "node:assert/strict";
import { TIP_SEARCH_HIGHLIGHT_LIMIT, tipSearchHighlight, tipSearchResults } from "../src/model/tipSearch.js";

const option = (id, label) => ({ id, searchText: `${label} ${id}`.toLowerCase() });

test("all leaves containing the search text are highlighted, ignoring case and surrounding spaces", () => {
  const options = [option("n-1", "Escherichia_coli"), option("n-2", "Shigella_flexneri"), option("n-3", "E_fergusonii")];
  const result = tipSearchHighlight(options, "  ESCH ");
  assert.deepEqual([...result.tipSearchLeafIds], ["n-1"]);
  assert.equal(result.tipSearchMatchCount, 1);
  assert.deepEqual([...tipSearchHighlight(options, "_").tipSearchLeafIds], ["n-1", "n-2", "n-3"]);
});

test("an empty search or no match highlights nothing, with the same empty set each time", () => {
  const options = [option("n-1", "a")];
  const empty = tipSearchHighlight(options, "   ");
  assert.equal(empty.tipSearchMatchCount, 0);
  assert.equal(empty.tipSearchLeafIds.size, 0);
  assert.equal(tipSearchHighlight(options, "zzz").tipSearchLeafIds, empty.tipSearchLeafIds);
});

test("too many matches are counted but not highlighted", () => {
  const options = Array.from({ length: TIP_SEARCH_HIGHLIGHT_LIMIT + 1 }, (_, i) => option(`n-${i}`, `leaf${i}`));
  const result = tipSearchHighlight(options, "leaf");
  assert.equal(result.tipSearchMatchCount, TIP_SEARCH_HIGHLIGHT_LIMIT + 1);
  assert.equal(result.tipSearchLeafIds.size, 0);
  assert.equal(tipSearchHighlight(options.slice(1), "leaf").tipSearchLeafIds.size, TIP_SEARCH_HIGHLIGHT_LIMIT);
});

test("the search box lists the first matches in tree order and counts them all", () => {
  const options = Array.from({ length: 30 }, (_, i) => option(`n-${i}`, `leaf${i}`));
  const { count, results } = tipSearchResults(options, "LEAF1");
  assert.equal(count, 11);
  assert.deepEqual(results.map((item) => item.id), ["n-1", "n-10", "n-11", "n-12", "n-13", "n-14", "n-15", "n-16", "n-17", "n-18"]);
  assert.deepEqual(tipSearchResults(options, " "), { count: 0, results: [] });
});
