// Time trees: whether a tree's branch lengths are time, node ages, and node age intervals such as
// BEAST's height_95%_HPD or MCMCTree's 95%. Pure functions over Biloba's TreeNode, so they run in
// tests and the worker; results are cached per tree object (cachedNewickTree gives one shared,
// never-changed object per Newick text).
//
// Age of a node = (distance of the farthest tip from the root) − (its own distance from the root):
// the youngest tip is 0 and ages grow towards the root, as iTOL's "Display as age". That is time
// only when branch lengths are time: a dated tree (BEAST, MCMCTree, LSD2, chronos), possibly with
// tips sampled at different times. For a tree in substitutions per site the numbers mean nothing,
// so ages are offered only for trees recognised (or declared) as time trees.

/** Tips may differ in height by this share of the tree's height and the tree still counts as ultrametric. */
export const ultrametricTolerance = 1e-3;

/** A node whose age lies outside its interval by more than this share of the tree's height is a mismatch. */
const intervalTolerance = 0.01;

/** The share of internal nodes an attribute must be on to be offered as an interval source. */
const intervalSourceShare = 0.5;

/** branchLengthsAreTime setting values. */
export const branchLengthsAreTimeValues = ["auto", "yes", "no"];

/**
 * @typedef {object} IntervalSource
 * @property {string} key The attribute name, e.g. "height_95%_HPD".
 * @property {number} count How many internal nodes have it.
 * @property {boolean} age Whether it is a node age interval (not a branch length or rate interval).
 */

/**
 * @typedef {object} TimeTreeInfo
 * @property {number} height Distance of the farthest tip from the root.
 * @property {number} minTipHeight Distance of the nearest tip from the root.
 * @property {number} tipCount
 * @property {number} internalCount
 * @property {boolean} ultrametric All tips at the same distance from the root (within ultrametricTolerance).
 * @property {IntervalSource[]} intervalSources Two-number attributes on most internal nodes, best first.
 * @property {string | null} ageIntervalKey The attribute used for node age intervals by default.
 * @property {"intervals" | "ultrametric" | null} reason Why the tree counts as a time tree, if it does.
 * @property {boolean} autoTimeTree The tree is recognised as a time tree.
 * @property {Map<string, number>} ages Age of every node, by node id.
 */

/** @type {TimeTreeInfo} */
const emptyInfo = Object.freeze({
  height: 0,
  minTipHeight: 0,
  tipCount: 0,
  internalCount: 0,
  ultrametric: false,
  intervalSources: [],
  ageIntervalKey: null,
  reason: null,
  autoTimeTree: false,
  ages: new Map()
});

const infoCache = new WeakMap();

/**
 * An interval from an attribute value: two finite numbers, smallest first; else null.
 * @param {unknown} value
 * @returns {[number, number] | null}
 */
export function intervalValue(value) {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const numbers = value.map((item) => (String(item ?? "").trim() === "" ? Number.NaN : Number(item)));
  if (!numbers.every(Number.isFinite)) return null;
  return numbers[0] <= numbers[1] ? [numbers[0], numbers[1]] : [numbers[1], numbers[0]];
}

/**
 * The interval a node has for an attribute.
 * @param {{ annotation?: Record<string, unknown> }} node
 * @param {string | null | undefined} key
 */
export function nodeInterval(node, key) {
  return key ? intervalValue(node?.annotation?.[key]) : null;
}

// How likely an attribute is a node age interval: 0 = not an age (branch length or rate),
// 1 = unknown, 2 and up = an age (picked automatically).
function intervalKeyRank(key) {
  const name = key.toLowerCase();
  if (name.includes("length") || name.includes("rate")) return 0;
  if (name.includes("height") && name.includes("95")) return 4;
  if (name.includes("95")) return 3;
  if (name.includes("height") || name.includes("age")) return 2;
  return 1;
}

/**
 * What a tree's branch lengths look like: its height, whether it is ultrametric, its age interval
 * attributes and every node's age. Cached per tree object.
 * @param {import("./types.js").TreeNode | null | undefined} tree
 * @returns {TimeTreeInfo}
 */
export function timeTreeInfo(tree) {
  if (!tree) return emptyInfo;
  const cached = infoCache.get(tree);
  if (cached) return cached;

  /** @type {Map<string, number>} */
  const depths = new Map();
  /** @type {Map<string, number>} */
  const keyCounts = new Map();
  let height = 0;
  let minTipHeight = Number.POSITIVE_INFINITY;
  let tipCount = 0;
  let internalCount = 0;
  // Iterative, so ladder-like trees do not overflow the stack.
  const pending = [[tree, 0]];
  while (pending.length) {
    const [node, depth] = /** @type {[any, number]} */ (pending.pop());
    depths.set(node.id, depth);
    if (!node.children.length) {
      tipCount += 1;
      if (depth > height) height = depth;
      if (depth < minTipHeight) minTipHeight = depth;
      continue;
    }
    internalCount += 1;
    for (const [key, value] of Object.entries(node.annotation || {})) {
      if (intervalValue(value)) keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
    }
    for (const child of node.children) {
      const length = Number.isFinite(child.length) ? Math.max(child.length, 0) : 0;
      pending.push([child, depth + length]);
    }
  }
  if (!tipCount) minTipHeight = 0;

  const needed = Math.max(1, Math.ceil(internalCount * intervalSourceShare));
  const intervalSources = [...keyCounts]
    .filter(([, count]) => count >= needed)
    .map(([key, count]) => ({ key, count, rank: intervalKeyRank(key) }))
    .sort((a, b) => b.rank - a.rank || b.count - a.count || a.key.localeCompare(b.key))
    .map(({ key, count, rank }) => ({ key, count, age: rank > 0 }));
  const ageIntervalKey = intervalSources.find((source) => intervalKeyRank(source.key) >= 2)?.key ?? null;

  const ultrametric = tipCount >= 2 && height > 0 && (height - minTipHeight) <= ultrametricTolerance * height;
  const reason = ageIntervalKey ? "intervals" : ultrametric ? "ultrametric" : null;

  /** @type {Map<string, number>} */
  const ages = new Map();
  depths.forEach((depth, id) => ages.set(id, Math.max(height - depth, 0)));

  const info = Object.freeze({
    height,
    minTipHeight,
    tipCount,
    internalCount,
    ultrametric,
    intervalSources,
    ageIntervalKey,
    reason,
    autoTimeTree: Boolean(reason) && height > 0,
    ages
  });
  infoCache.set(tree, info);
  return info;
}

/**
 * Whether a tree is shown as a time tree, from the branchLengthsAreTime setting ("auto" follows
 * what the tree looks like).
 * @param {TimeTreeInfo} info
 * @param {string} [setting]
 */
export function isTimeTree(info, setting = "auto") {
  if (!info || !(info.height > 0)) return false;
  if (setting === "yes") return true;
  if (setting === "no") return false;
  return info.autoTimeTree;
}

/**
 * The interval attribute to use: the chosen one if the tree has it, else the tree's default.
 * @param {TimeTreeInfo} info
 * @param {string} [chosen]
 */
export function resolvedIntervalKey(info, chosen) {
  if (chosen && info.intervalSources.some((source) => source.key === chosen)) return chosen;
  return info.ageIntervalKey;
}

const mismatchCache = new WeakMap();

/**
 * How many internal nodes with an interval have their age outside it (beyond 1% of the tree's
 * height): a sign that the tree was rerooted, or that the interval is not an age.
 * @param {import("./types.js").TreeNode | null | undefined} tree
 * @param {string | null | undefined} key
 * @returns {{ checked: number, outside: number }}
 */
export function intervalMismatch(tree, key) {
  if (!tree || !key) return { checked: 0, outside: 0 };
  let byKey = mismatchCache.get(tree);
  if (!byKey) {
    byKey = new Map();
    mismatchCache.set(tree, byKey);
  }
  if (byKey.has(key)) return byKey.get(key);
  const info = timeTreeInfo(tree);
  const tolerance = info.height * intervalTolerance;
  let checked = 0;
  let outside = 0;
  const pending = [tree];
  while (pending.length) {
    const node = pending.pop();
    if (!node.children.length) continue;
    const interval = nodeInterval(node, key);
    if (interval) {
      checked += 1;
      const age = info.ages.get(node.id) ?? 0;
      if (age < interval[0] - tolerance || age > interval[1] + tolerance) outside += 1;
    }
    node.children.forEach((child) => pending.push(child));
  }
  const result = { checked, outside };
  byKey.set(key, result);
  return result;
}

/** True when so many nodes miss their interval that the intervals and ages do not belong together. */
export function intervalsMismatched({ checked, outside }) {
  return checked > 0 && outside / checked > 0.2;
}

/**
 * @typedef {object} TimeScale
 * @property {number} factor Displayed time units per branch length unit.
 * @property {number} offset Displayed time of the youngest tip.
 * @property {boolean} forward Dates (growing towards the tips) instead of ages (growing towards the root).
 * @property {(age: number) => number} value Displayed time for an age in branch length units.
 * @property {(value: number) => number} age Age in branch length units for a displayed time.
 */

/**
 * How ages are shown: multiplied by a factor (or scaled so the root has a given age), plus an
 * offset, as ages before present or as dates.
 * @param {TimeTreeInfo} info
 * @param {Record<string, any>} settings timeScaleMode, timeScaleFactor, timeRootAge, timeDirection, timeOffset.
 * @returns {TimeScale}
 */
export function timeScale(info, settings = {}) {
  const rootAge = Number(settings.timeRootAge);
  let factor = settings.timeScaleMode === "root-age" && rootAge > 0 && info?.height > 0
    ? rootAge / info.height
    : Number(settings.timeScaleFactor);
  if (!(Number.isFinite(factor) && factor > 0)) factor = 1;
  const offsetValue = Number(settings.timeOffset);
  const offset = Number.isFinite(offsetValue) ? offsetValue : 0;
  const forward = settings.timeDirection === "date";
  return {
    factor,
    offset,
    forward,
    value: (age) => (forward ? offset - age * factor : offset + age * factor),
    age: (value) => (forward ? (offset - value) / factor : (value - offset) / factor)
  };
}

/**
 * A number for a label: rounded to `decimals` places, or with up to 4 significant digits when
 * decimals is null (trailing zeros dropped either way only in the automatic case).
 * @param {number} value
 * @param {number | null | undefined} decimals
 */
export function formatTimeValue(value, decimals) {
  if (!Number.isFinite(value)) return "";
  if (Number.isInteger(decimals) && decimals >= 0) return value.toFixed(Math.min(decimals, 12));
  const rounded = Number(value.toPrecision(4));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** @type {WeakMap<object, Map<string, Map<string, number[]>>>} */
const intervalCache = new WeakMap();

/**
 * Every node's interval for an attribute (node id → [low, high]), cached per tree and key.
 * @param {import("./types.js").TreeNode | null | undefined} tree
 * @param {string | null | undefined} key
 * @returns {Map<string, number[]>}
 */
export function nodeAgeIntervals(tree, key) {
  if (!tree || !key) return new Map();
  let byKey = intervalCache.get(tree);
  if (!byKey) {
    byKey = new Map();
    intervalCache.set(tree, byKey);
  }
  const cached = byKey.get(key);
  if (cached) return cached;
  /** @type {Map<string, number[]>} */
  const intervals = new Map();
  const pending = [tree];
  while (pending.length) {
    const node = pending.pop();
    const interval = nodeInterval(node, key);
    if (interval) intervals.set(node.id, interval);
    (node.children || []).forEach((child) => pending.push(child));
  }
  byKey.set(key, intervals);
  return intervals;
}

/**
 * Where node bars go, as distances from the root along each node's own branch line: from the
 * older end of the interval (`from`) to the younger (`to`). Placed relative to the node itself, so
 * a bar is always centred on its node's age even where the drawing rounds branch lengths.
 * @param {{ id: string, isLeaf?: boolean }[]} nodes The shown nodes.
 * @param {object} options
 * @param {Map<string, number[]>} options.intervals Age intervals by node id, in branch length units.
 * @param {Map<string, number>} options.ages Node ages by id.
 * @param {(id: string) => number | undefined} options.distanceOf A shown node's distance from the root.
 * @param {boolean} [options.includeTips]
 * @returns {{ id: string, from: number, to: number }[]}
 */
export function nodeBarSpans(nodes, { intervals, ages, distanceOf, includeTips = false }) {
  const spans = [];
  nodes.forEach((node) => {
    if (node.isLeaf && !includeTips) return;
    const interval = intervals.get(node.id);
    const age = ages.get(node.id);
    const distance = distanceOf(node.id);
    if (!interval || !Number.isFinite(age) || !Number.isFinite(distance)) return;
    spans.push({ id: node.id, from: distance + (age - interval[1]), to: distance + (age - interval[0]) });
  });
  return spans;
}

/**
 * The ages a time tree spans, as shown on the axis: from the youngest tip to the root, or to the
 * oldest end of a node's age interval when one is older. In displayed time units.
 * @param {TimeTreeInfo} info
 * @param {TimeScale} scale
 * @param {Map<string, number[]> | null | undefined} intervals
 * @returns {{ low: number, high: number }}
 */
export function shownAgeRange(info, scale, intervals) {
  let oldest = info.height;
  for (const [, high] of intervals?.values() || []) {
    if (high > oldest) oldest = high;
  }
  return { low: scale.value(0), high: scale.value(oldest) };
}
