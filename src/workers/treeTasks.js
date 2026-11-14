import { pruneNewickWithTreemmer } from "../pruning.js";
import { rerootNewickByMethod } from "../rerooting.js";

// The slow tree operations, by name. Each takes its arguments and an onProgress(fraction)
// callback, and returns plain data (it may run in a worker).
export const treeTasks = {
  reroot: ({ newick, method }, onProgress) => rerootNewickByMethod(newick, method, { onProgress }),
  prune: ({ newick, options }, onProgress) => pruneNewickWithTreemmer(newick, { ...options, onProgress })
};
