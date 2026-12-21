// The rerooting code before 2026-11-09 (slow but simple), kept only to check the fast version
// gives the same roots. Do not use in the app.
import { readNewick, writeNewick } from "phylojs";

const EPSILON = 1e-12;

export const rerootMethods = [
  { id: "midpoint", label: "Midpoint (MP)", hint: "Longest leaf-to-leaf midpoint" },
  { id: "minvar", label: "Minimum Variance (MinVAR)", hint: "Lowest root-to-leaf variance" },
  { id: "mad", label: "Minimal ancestor deviation (MAD)", hint: "Lowest ancestor deviation" }
];

const methodNames = {
  midpoint: "Midpoint (MP)",
  minvar: "Minimum Variance (MinVAR)",
  mad: "Minimal ancestor deviation (MAD)"
};

// onProgress(fraction), if given, is called while MinVAR and MAD search the branches.
export function rerootNewickByMethod(source, method, { onProgress } = {}) {
  const tree = readNewick(source.trim());
  const graph = buildTreeGraph(tree);
  let result;

  if (method === "midpoint") result = findMidpointRoot(graph);
  else if (method === "minvar") result = findMinvarRoot(graph, onProgress);
  else if (method === "mad") result = findMadRoot(graph, onProgress);
  else throw new Error("Unknown rerooting method");

  const edgeBaseNode = tree.getNode(result.edgeBaseNodeId);
  if (!edgeBaseNode) throw new Error("Could not resolve reroot edge");
  tree.reroot(edgeBaseNode, result.prop);
  return {
    newick: writeNewick(tree),
    result: {
      ...result,
      method,
      methodLabel: methodNames[method] || method
    }
  };
}

function buildTreeGraph(tree) {
  const nodes = tree.nodeList;
  const leaves = tree.leafList;
  if (leaves.length < 3) throw new Error("Automatic rerooting requires at least 3 leaves");
  if (tree.isNetwork?.()) throw new Error("Automatic rerooting is not available for networks");

  const adjacency = new Map(nodes.map((node) => [node.id, []]));
  const edges = [];
  let positiveLengths = 0;
  let totalLength = 0;

  for (const node of nodes) {
    if (!node.parent) continue;
    const length = node.branchLength;
    if (!Number.isFinite(length)) throw new Error("Automatic rerooting requires branch lengths on every branch");
    if (length < 0) throw new Error("Automatic rerooting requires non-negative branch lengths");
    if (length > EPSILON) positiveLengths += 1;
    totalLength += length;
    const edge = {
      childId: node.id,
      parentId: node.parent.id,
      length
    };
    edges.push(edge);
    adjacency.get(node.id).push({ nodeId: node.parent.id, length, edge });
    adjacency.get(node.parent.id).push({ nodeId: node.id, length, edge });
  }

  if (positiveLengths < 1 || totalLength <= EPSILON) throw new Error("Automatic rerooting requires a non-zero length tree");
  return {
    tree,
    nodes,
    leaves,
    leafIds: leaves.map((leaf) => leaf.id),
    edges,
    adjacency
  };
}

function findMidpointRoot(graph) {
  const first = graph.leafIds[0];
  const a = farthestLeafFrom(graph, first).nodeId;
  const farthest = farthestLeafFrom(graph, a);
  const b = farthest.nodeId;
  if (farthest.distance <= EPSILON) throw new Error("Could not find a positive leaf-to-leaf diameter");
  const path = pathBetween(graph, a, b);
  return rootOnPath(graph, path, farthest.distance / 2, {
    score: farthest.distance,
    method: "midpoint"
  });
}

function findMinvarRoot(graph, onProgress) {
  const pairData = buildLeafDistanceData(graph);
  let best = null;
  for (const [index, edge] of graph.edges.entries()) {
    onProgress?.(index / graph.edges.length);
    if (edge.length <= EPSILON) continue;
    const leafData = rootToLeafTermsForEdge(graph, edge);
    const candidate = optimizeQuadraticOnEdge(edge, leafData, (terms, x) => varianceScore(terms, x));
    if (!best || candidate.score < best.score) best = candidate;
  }
  if (!best) throw new Error("Could not find a positive branch for MinVAR rooting");
  return {
    edgeBaseNodeId: best.edge.childId,
    prop: best.x / best.edge.length,
    score: best.score,
    method: "minvar",
    pairCount: pairData.pairs.length
  };
}

function findMadRoot(graph, onProgress) {
  const pairData = buildLeafDistanceData(graph);
  if (pairData.pairs.length < 3) throw new Error("MAD rooting requires at least 3 informative leaf pairs");

  let best = null;
  for (const [index, edge] of graph.edges.entries()) {
    onProgress?.(index / graph.edges.length);
    if (edge.length <= EPSILON) continue;
    const leafData = rootToLeafTermsForEdge(graph, edge);
    const byLeaf = new Map(leafData.map((item) => [item.leafId, item]));
    let numerator = 0;
    let denominator = 0;

    for (const pair of pairData.pairs) {
      const a = byLeaf.get(pair.a);
      const b = byLeaf.get(pair.b);
      const interceptDiff = a.intercept - b.intercept;
      const slopeDiff = a.slope - b.slope;
      const weight = 1 / (pair.distance * pair.distance);
      numerator += weight * interceptDiff * slopeDiff;
      denominator += weight * slopeDiff * slopeDiff;
    }

    const x = clamp(denominator > EPSILON ? -numerator / denominator : edge.length / 2, 0, edge.length);
    const score = madScore(pairData.pairs, byLeaf, x);
    const candidate = { edge, x, score };
    if (!best || candidate.score < best.score) best = candidate;
  }

  if (!best) throw new Error("Could not find a positive branch for MAD rooting");
  return {
    edgeBaseNodeId: best.edge.childId,
    prop: best.x / best.edge.length,
    score: best.score,
    method: "mad",
    pairCount: pairData.pairs.length
  };
}

function farthestLeafFrom(graph, startId) {
  const distances = distancesFrom(graph, startId);
  let best = { nodeId: startId, distance: -Infinity };
  for (const leafId of graph.leafIds) {
    if (leafId === startId) continue;
    const distance = distances.get(leafId);
    if (distance > best.distance) best = { nodeId: leafId, distance };
  }
  return best;
}

function distancesFrom(graph, startId, blockedEdge = null) {
  const distances = new Map([[startId, 0]]);
  const stack = [startId];
  while (stack.length) {
    const nodeId = stack.pop();
    const base = distances.get(nodeId);
    for (const next of graph.adjacency.get(nodeId) || []) {
      if (blockedEdge && sameEdge(next.edge, blockedEdge)) continue;
      if (distances.has(next.nodeId)) continue;
      distances.set(next.nodeId, base + next.length);
      stack.push(next.nodeId);
    }
  }
  return distances;
}

function pathBetween(graph, startId, endId) {
  const visited = new Set([startId]);
  const stack = [{ nodeId: startId, path: [{ nodeId: startId, edge: null, length: 0 }] }];
  while (stack.length) {
    const current = stack.pop();
    if (current.nodeId === endId) return current.path;
    for (const next of graph.adjacency.get(current.nodeId) || []) {
      if (visited.has(next.nodeId)) continue;
      visited.add(next.nodeId);
      stack.push({
        nodeId: next.nodeId,
        path: [...current.path, { nodeId: next.nodeId, edge: next.edge, length: next.length }]
      });
    }
  }
  throw new Error("Could not trace the tree diameter path");
}

function rootOnPath(graph, path, targetDistance, extra = {}) {
  let traversed = 0;
  for (let index = 1; index < path.length; index += 1) {
    const step = path[index];
    const previous = path[index - 1];
    const nextTraversed = traversed + step.length;
    if (targetDistance <= nextTraversed + EPSILON) {
      const edge = step.edge;
      const fromPrevious = clamp(targetDistance - traversed, 0, step.length);
      const prop = edge.childId === previous.nodeId
        ? fromPrevious / edge.length
        : (edge.length - fromPrevious) / edge.length;
      return {
        edgeBaseNodeId: edge.childId,
        prop: clamp(prop, 0, 1),
        ...extra
      };
    }
    traversed = nextTraversed;
  }
  throw new Error("Could not locate the reroot point on the diameter");
}

function rootToLeafTermsForEdge(graph, edge) {
  const childDistances = distancesFrom(graph, edge.childId, edge);
  const parentDistances = distancesFrom(graph, edge.parentId, edge);
  return graph.leafIds.map((leafId) => {
    if (childDistances.has(leafId)) {
      return { leafId, intercept: childDistances.get(leafId), slope: 1 };
    }
    return { leafId, intercept: parentDistances.get(leafId) + edge.length, slope: -1 };
  });
}

function optimizeQuadraticOnEdge(edge, terms, scoreAt) {
  const n = terms.length;
  const meanIntercept = terms.reduce((sum, item) => sum + item.intercept, 0) / n;
  const meanSlope = terms.reduce((sum, item) => sum + item.slope, 0) / n;
  const meanInterceptSlope = terms.reduce((sum, item) => sum + item.intercept * item.slope, 0) / n;
  const meanSlopeSquared = terms.reduce((sum, item) => sum + item.slope * item.slope, 0) / n;
  const denominator = meanSlopeSquared - meanSlope * meanSlope;
  const candidates = [0, edge.length];
  if (denominator > EPSILON) {
    candidates.push(clamp(-(meanInterceptSlope - meanIntercept * meanSlope) / denominator, 0, edge.length));
  }

  return candidates.reduce((best, x) => {
    const score = scoreAt(terms, x);
    const candidate = { edge, x, score };
    return !best || candidate.score < best.score ? candidate : best;
  }, null);
}

function varianceScore(terms, x) {
  const values = terms.map((item) => item.intercept + item.slope * x);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
}

function buildLeafDistanceData(graph) {
  const distanceMaps = new Map(graph.leafIds.map((leafId) => [leafId, distancesFrom(graph, leafId)]));
  const pairs = [];
  for (let i = 0; i < graph.leafIds.length; i += 1) {
    for (let j = i + 1; j < graph.leafIds.length; j += 1) {
      const a = graph.leafIds[i];
      const b = graph.leafIds[j];
      const distance = distanceMaps.get(a).get(b);
      if (distance > EPSILON) pairs.push({ a, b, distance });
    }
  }
  return { pairs, distanceMaps };
}

function madScore(pairs, byLeaf, x) {
  const total = pairs.reduce((sum, pair) => {
    const a = byLeaf.get(pair.a);
    const b = byLeaf.get(pair.b);
    const diff = (a.intercept + a.slope * x) - (b.intercept + b.slope * x);
    return sum + (diff / pair.distance) ** 2;
  }, 0);
  return Math.sqrt(total / pairs.length);
}

function sameEdge(a, b) {
  return a.childId === b.childId && a.parentId === b.parentId;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
