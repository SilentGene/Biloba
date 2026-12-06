import { summarizeDatasetMatches } from "../../datasets/matchSummary.js";

// How many of a dataset's rows match the tree.
export function useDatasetMatching({ tree }) {
  return { summarizeDatasetMatches: (dataset) => summarizeDatasetMatches(dataset, tree) };
}
