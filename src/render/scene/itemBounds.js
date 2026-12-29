// Bounds of scene items that are known when they are drawn, so the painter need not ask paper.js
// for them (computing `strokeBounds` of every item made the first paint of a 50,000-tip tree take
// seconds). The painter only uses bounds to skip items outside the repainted area, so a box that
// is a little too large is harmless; one that is too small would leave parts unpainted.

/** @typedef {{ left: number, top: number, right: number, bottom: number }} Box */

/** @type {WeakMap<object, Box>} */
const knownBounds = new WeakMap();

/**
 * The bounds of any scene item, kept once asked for: items never move once drawn (hovering adds new
 * items instead).
 * @param {any} item @returns {Box}
 */
export function itemBounds(item) {
  let bounds = knownBounds.get(item);
  if (!bounds) {
    const b = item.strokeBounds;
    bounds = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    knownBounds.set(item, bounds);
  }
  return bounds;
}

/**
 * A straight line from `from` to `to` (round or butt caps): the box around its ends, widened by
 * half the stroke on every side.
 * @param {object} item
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} strokeWidth
 */
export function rememberLineBounds(item, from, to, strokeWidth) {
  const half = Math.max(0, Number(strokeWidth) || 0) / 2;
  knownBounds.set(item, {
    left: Math.min(from[0], to[0]) - half,
    top: Math.min(from[1], to[1]) - half,
    right: Math.max(from[0], to[0]) + half,
    bottom: Math.max(from[1], to[1]) + half
  });
}

/**
 * A circle with the given center and radius and an optional stroke.
 * @param {object} item
 * @param {number[]} center
 * @param {number} radius
 * @param {number} strokeWidth 0 when the circle has no stroke.
 */
export function rememberCircleBounds(item, center, radius, strokeWidth) {
  const reach = radius + Math.max(0, Number(strokeWidth) || 0) / 2;
  knownBounds.set(item, {
    left: center[0] - reach,
    top: center[1] - reach,
    right: center[0] + reach,
    bottom: center[1] + reach
  });
}
