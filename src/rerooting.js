import { parseNewickTree as readNewick, writeNewickTree as writeNewick } from "./io/newickText.js";
import { rerootTree } from "./io/rerootTree.js";
import { msg } from "./i18nCore.js";

const EPSILON = 1e-12;

export const rerootMethods = [
  { id: "midpoint", label: msg("Midpoint (MP)"), hint: msg("Longest leaf-to-leaf midpoint") },
  { id: "minvar", label: msg("Minimum Variance (MinVAR)"), hint: msg("Lowest root-to-leaf variance") },
  { id: "mad", label: msg("Minimal ancestor deviation (MAD)"), hint: msg("Lowest ancestor deviation") }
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
  else throw new Error(msg("Unknown rerooting method"));

  const edgeBaseNode = tree.getNode(result.edgeBaseNodeId);
  if (!edgeBaseNode) throw new Error(msg("Could not resolve reroot edge"));
  rerootTree(tree, edgeBaseNode, result.prop);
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
  if (leaves.length < 3) throw new Error(msg("Automatic rerooting requires at least 3 leaves"));
  if (tree.isNetwork?.()) throw new Error(msg("Automatic rerooting is not available for networks"));

  const adjacency = new Map(nodes.map((node) => [node.id, []]));
  const edges = [];
  let positiveLengths = 0;
  let totalLength = 0;

  for (const node of nodes) {
    if (!node.parent) continue;
    const length = node.branchLength;
    if (!Number.isFinite(length)) throw new Error(msg("Automatic rerooting requires branch lengths on every branch"));
    if (length < 0) throw new Error(msg("Automatic rerooting requires non-negative branch lengths"));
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

  if (positiveLengths < 1 || totalLength <= EPSILON) throw new Error(msg("Automatic rerooting requires a non-zero length tree"));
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
  if (farthest.distance <= EPSILON) throw new Error(msg("Could not find a positive leaf-to-leaf diameter"));
  const path = pathBetween(graph, a, b);
  return rootOnPath(graph, path, farthest.distance / 2, {
    score: farthest.distance,
    method: "midpoint"
  });
}

// The tree as arrays (index per node) for the per-branch searches: each node's parent, branch
// length and children, and the tips in depth-first order so that the tips below any node are one
// slice [leafStart, leafEnd) of `leafOrder`; the nodes below it are preorder[nodeStart + 1 .. nodeEnd).
function indexTree(graph) {
  const nodes = graph.nodes;
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const count = nodes.length;
  const parent = new Int32Array(count).fill(-1);
  const length = new Float64Array(count);
  const children = Array.from({ length: count }, () => []);
  for (const edge of graph.edges) {
    const child = index.get(edge.childId);
    const up = index.get(edge.parentId);
    parent[child] = up;
    length[child] = edge.length;
    children[up].push(child);
  }
  const root = parent.findIndex((value) => value === -1);
  const leafOrder = [];
  const leafStart = new Int32Array(count);
  const leafEnd = new Int32Array(count);
  const nodeStart = new Int32Array(count);
  const nodeEnd = new Int32Array(count);
  const preorder = [];
  const stack = [[root, false]];
  while (stack.length) {
    const [node, done] = stack.pop();
    if (done) {
      leafEnd[node] = leafOrder.length;
      nodeEnd[node] = preorder.length;
      continue;
    }
    nodeStart[node] = preorder.length;
    preorder.push(node);
    leafStart[node] = leafOrder.length;
    stack.push([node, true]);
    if (!children[node].length) leafOrder.push(node);
    for (let i = children[node].length - 1; i >= 0; i -= 1) stack.push([children[node][i], false]);
  }
  return { index, count, parent, length, children, root, leafOrder: Int32Array.from(leafOrder), leafStart, leafEnd, preorder, nodeStart, nodeEnd };
}

function findMinvarRoot(graph, onProgress) {
  const tree = indexTree(graph);
  const { children, preorder, count } = tree;
  const total = graph.leafIds.length;
  // Below each node v: its tip count and the sums of distances (and squared distances) to them.
  const tipsBelow = new Float64Array(count);
  const sumBelow = new Float64Array(count);
  const squaresBelow = new Float64Array(count);
  for (let index = preorder.length - 1; index >= 0; index -= 1) {
    const v = preorder[index];
    if (!children[v].length) {
      tipsBelow[v] = 1;
      continue;
    }
    for (const c of children[v]) {
      const length = tree.length[c];
      tipsBelow[v] += tipsBelow[c];
      sumBelow[v] += sumBelow[c] + length * tipsBelow[c];
      squaresBelow[v] += squaresBelow[c] + 2 * length * sumBelow[c] + length * length * tipsBelow[c];
    }
  }
  // From each node v to all tips: the same sums, moved down from the root.
  const sumAll = new Float64Array(count);
  const squaresAll = new Float64Array(count);
  sumAll[tree.root] = sumBelow[tree.root];
  squaresAll[tree.root] = squaresBelow[tree.root];
  for (const p of preorder) {
    for (const c of children[p]) {
      const length = tree.length[c];
      const fromPBelow = sumBelow[c] + length * tipsBelow[c];
      const fromPOther = sumAll[p] - fromPBelow;
      sumAll[c] = sumAll[p] + length * (total - 2 * tipsBelow[c]);
      squaresAll[c] = squaresAll[p] + total * length * length + 2 * length * (fromPOther - fromPBelow);
    }
  }

  let best = null;
  for (const [edgeIndex, edge] of graph.edges.entries()) {
    if (edgeIndex % 1024 === 0) onProgress?.(edgeIndex / graph.edges.length);
    if (edge.length <= EPSILON) continue;
    const c = tree.index.get(edge.childId);
    const p = tree.index.get(edge.parentId);
    const length = edge.length;
    // Root at x from c: tips below c are at dist(c, tip) + x, the others at dist(p, tip) + length - x.
    const k = tipsBelow[c];
    const m = total - k;
    const belowSum = sumBelow[c];
    const belowSquares = squaresBelow[c];
    const otherSum = sumAll[p] - (belowSum + length * k);
    const otherSquares = squaresAll[p] - (belowSquares + 2 * length * belowSum + length * length * k);
    const variance = (x) => {
      const sum = belowSum + k * x + otherSum + m * (length - x);
      const squares = belowSquares + 2 * x * belowSum + k * x * x
        + otherSquares + 2 * (length - x) * otherSum + m * (length - x) * (length - x);
      const mean = sum / total;
      return Math.max(0, squares / total - mean * mean);
    };
    // Where the variance is lowest on this branch (as optimizeQuadraticOnEdge does).
    const meanIntercept = (belowSum + otherSum + m * length) / total;
    const meanSlope = (k - m) / total;
    const meanInterceptSlope = (belowSum - otherSum - m * length) / total;
    const denominator = 1 - meanSlope * meanSlope;
    const candidates = [0, length];
    if (denominator > EPSILON) {
      candidates.push(clamp(-(meanInterceptSlope - meanIntercept * meanSlope) / denominator, 0, length));
    }
    for (const x of candidates) {
      const score = variance(x);
      if (!best || score < best.score) best = { edge, x, score };
    }
  }
  if (!best) throw new Error(msg("Could not find a positive branch for MinVAR rooting"));
  return {
    edgeBaseNodeId: best.edge.childId,
    prop: best.x / best.edge.length,
    score: best.score,
    method: "minvar"
  };
}

// MAD: the root with the smallest mean squared relative deviation over all tip pairs. A pair's
// deviation is (d(r, i) - d(r, j)) / d(i, j), where r is the point the root's path meets the path
// between i and j.
//
// With the root on branch (p, c), at x from c:
// - pairs with one tip below c and one not: their path holds the branch, the deviation is
//   (u + 2x) / D, so together they make a quadratic in x (sums s0, s1, s2 per branch);
// - pairs with both tips below c: met where c is, whichever branch above c holds the root:
//   inside[c], built from the children up;
// - pairs with both tips not below c: the same for every root on c's side: outside[c], built
//   from the root down.
//
// Each tip pair is visited once, at the node p where its two tips meet. With D = d(i, j), h the
// distance from p down to a node on the way to i, and a = d(p, i) - d(p, j), the deviation measured
// at that node is (a - 2h) / D. Its square is a quadratic in h, so each tip only keeps the sums of
// 1 / D^2, a / D^2 and a^2 / D^2 over its pairs at p; added up from the tips to p they give the
// sums of every branch below p.
function findMadRoot(graph, onProgress) {
  const tree = indexTree(graph);
  const { children, parent, preorder, nodeStart, nodeEnd, leafOrder, leafStart, leafEnd, count } = tree;
  const inside = new Float64Array(count);
  const outside = new Float64Array(count);
  // Per node c: its tips paired with tips outside its parent; per parent: its children's tips
  // paired with each other (all measured from the parent).
  const toOutside = new Float64Array(count);
  const betweenChildren = new Map();
  const s0 = new Float64Array(count);
  const s1 = new Float64Array(count);
  const s2 = new Float64Array(count);
  // For the current p: distance from p, and the three sums, per node and (in leaf order) per tip.
  const down = new Float64Array(count);
  const nodeSums = [0, 1, 2].map(() => new Float64Array(count));
  const tipDown = new Float64Array(leafOrder.length);
  const tipSums = [0, 1, 2].map(() => new Float64Array(leafOrder.length));
  const [w0, w1, w2] = nodeSums;
  const allPairs = leafOrder.length * (leafOrder.length - 1) / 2;
  let pairCount = 0;
  let pairsVisited = 0;

  const internal = preorder.filter((node) => children[node].length);
  for (let step = internal.length - 1; step >= 0; step -= 1) {
    const p = internal[step];
    const kids = children[p];
    down[p] = 0;
    for (let at = nodeStart[p] + 1; at < nodeEnd[p]; at += 1) {
      const node = preorder[at];
      down[node] = down[parent[node]] + tree.length[node];
      if (!children[node].length) tipDown[leafStart[node]] = down[node];
    }
    for (const sums of tipSums) sums.fill(0, leafStart[p], leafEnd[p]);

    let within = 0;
    const between = [];
    for (let a = 0; a < kids.length; a += 1) {
      within += inside[kids[a]];
      for (let b = a + 1; b < kids.length; b += 1) {
        const start = leafStart[kids[b]];
        const end = leafEnd[kids[b]];
        let sum = 0;
        for (let i = leafStart[kids[a]]; i < leafEnd[kids[a]]; i += 1) {
          onProgress?.(pairsVisited / allPairs);
          const result = addTipPairs(tipDown, tipSums, i, start, end);
          sum += result.sum;
          pairCount += result.count;
          pairsVisited += end - start;
        }
        between.push({ a: kids[a], b: kids[b], sum });
        within += sum;
      }
    }
    inside[p] = within;
    betweenChildren.set(p, between);

    for (let at = nodeEnd[p] - 1; at > nodeStart[p]; at -= 1) {
      const node = preorder[at];
      for (let k = 0; k < 3; k += 1) {
        let sum = 0;
        if (!children[node].length) sum = tipSums[k][leafStart[node]];
        else for (const child of children[node]) sum += nodeSums[k][child];
        nodeSums[k][node] = sum;
      }
      const h = down[node];
      s0[node] += w0[node];
      s1[node] += w1[node] - 2 * h * w0[node];
      s2[node] += w2[node] - 4 * h * w1[node] + 4 * h * h * w0[node];
      if (parent[node] !== p) {
        const up = down[parent[node]];
        toOutside[node] += w2[node] - 4 * up * w1[node] + 4 * up * up * w0[node];
      }
    }
  }

  for (const p of internal) {
    const between = betweenChildren.get(p);
    for (const c of children[p]) {
      let sum = outside[p];
      for (const s of children[p]) if (s !== c) sum += inside[s] + toOutside[s];
      for (const pair of between) if (pair.a !== c && pair.b !== c) sum += pair.sum;
      outside[c] = sum;
    }
  }

  if (pairCount < 3) throw new Error(msg("MAD rooting requires at least 3 informative leaf pairs"));
  let best = null;
  for (const edge of graph.edges) {
    if (edge.length <= EPSILON) continue;
    const c = tree.index.get(edge.childId);
    const x = clamp(4 * s0[c] > EPSILON ? -s1[c] / (2 * s0[c]) : edge.length / 2, 0, edge.length);
    const total = inside[c] + outside[c] + s2[c] + 4 * x * s1[c] + 4 * x * x * s0[c];
    const score = Math.sqrt(Math.max(0, total) / pairCount);
    if (!best || score < best.score) best = { edge, x, score };
  }

  if (!best) throw new Error(msg("Could not find a positive branch for MAD rooting"));
  return {
    edgeBaseNodeId: best.edge.childId,
    prop: best.x / best.edge.length,
    score: best.score,
    method: "mad",
    pairCount
  };
}

// Adds the pairs of tip i with the tips [start, end) to the sums of both tips.
function addTipPairs(down, [w0, w1, w2], i, start, end) {
  const di = down[i];
  let i0 = 0;
  let i1 = 0;
  let i2 = 0;
  let count = 0;
  for (let j = start; j < end; j += 1) {
    const dj = down[j];
    const d = di + dj;
    if (d <= EPSILON) continue;
    const difference = di - dj;
    const weight = 1 / (d * d);
    const weighted = weight * difference;
    const squared = weighted * difference;
    i0 += weight;
    i1 += weighted;
    i2 += squared;
    w0[j] += weight;
    w1[j] -= weighted;
    w2[j] += squared;
    count += 1;
  }
  w0[i] += i0;
  w1[i] += i1;
  w2[i] += i2;
  return { sum: i2, count };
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
  throw new Error(msg("Could not trace the tree diameter path"));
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
  throw new Error(msg("Could not locate the reroot point on the diameter"));
}

function sameEdge(a, b) {
  return a.childId === b.childId && a.parentId === b.parentId;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
