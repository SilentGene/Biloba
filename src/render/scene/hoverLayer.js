// Hover highlighting without rebuilding the scene.
//
// The scene is drawn once without any hover state. While drawing, `mark(key, draw)` records which
// items each piece (a branch, a symbol, a leaf label, ...) became, and `anchor(key)` records a
// place in the drawing order. On hover, a piece is drawn again highlighted and inserted right above
// its original, which is hidden; extra items (the clade shading, the node halo) are inserted at
// their anchor. The result stacks exactly like a full redraw with the hover state would.
// New items are gathered and enter the scene together on `commit()`.

import { itemBounds } from "./itemBounds.js";

const sceneStart = Symbol("sceneStart");

/**
 * @param {any} contentGroup The paper.js group holding the tree content.
 */
export function createSceneRecorder(contentGroup) {
  /** @type {Map<string, { before: any, items: any[] }>} */
  const pieces = new Map();
  /** @type {Map<string, any>} */
  const anchors = new Map();

  function mark(key, draw) {
    const before = contentGroup.lastChild || null;
    const start = contentGroup.children.length;
    const result = draw();
    pieces.set(key, { before, items: contentGroup.children.slice(start) });
    return result;
  }

  function anchor(key) {
    anchors.set(key, contentGroup.lastChild || null);
  }

  return { anchor, anchors, mark, pieces };
}

// Make `children` the group's items in one pass. Paper's own insertAbove() and remove() renumber
// all later siblings for every single item, which froze the app for half a minute when hovering
// near the root of a 17,000-tip tree.
function setChildren(group, children) {
  const list = group.children;
  children.forEach((item, index) => {
    list[index] = item;
    item._index = index;
    item._parent = group;
  });
  list.length = children.length;
  group._changed(11); // paper's ChangeFlag.CHILDREN | GEOMETRY | APPEARANCE, as its insertChildren() sends
}

/**
 * A layer may sit on top of another (`base`): a piece the base layer has replaced is then replaced
 * again from the base layer's version (the search highlight under the hover highlight). Clear the
 * upper layer before changing the base layer.
 *
 * @param {{ base?: { replacement: (key: string) => any }, contentGroup: any, recorder: ReturnType<typeof createSceneRecorder>, collectContent: (draw: () => void) => any[] }} options
 */
export function createHoverLayer({ base, collectContent, contentGroup, recorder }) {
  let added = [];
  let hidden = [];
  // Pieces this layer replaced, as an upper layer sees them.
  const replacements = new Map();
  // Bounds (content coordinates) of what disappeared and what appeared since the last call to
  // takeChangedRegions(), so only those regions need repainting.
  let removedRegion = null;
  let addedRegion = null;

  const unite = (region, item) => {
    const b = itemBounds(item);
    if (b.left === b.right && b.top === b.bottom) return region;
    return region
      ? { left: Math.min(region.left, b.left), top: Math.min(region.top, b.top), right: Math.max(region.right, b.right), bottom: Math.max(region.bottom, b.bottom) }
      : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
  };
  // The items waiting for commit(), in drawing order, by the item they go right above.
  const waiting = new Map();

  function insertAfter(place, items) {
    if (!items.length) return;
    const key = place || sceneStart;
    if (!waiting.has(key)) waiting.set(key, []);
    waiting.get(key).push(...items);
  }

  // Put the items drawn since the last commit into the scene.
  function commit() {
    if (!waiting.size) return;
    const items = [...waiting.values()].flat();
    // Some shapes start out in the active layer; from the last on, taking them out is quick.
    for (let index = items.length - 1; index >= 0; index -= 1) items[index].remove();
    const children = [...(waiting.get(sceneStart) || [])];
    contentGroup.children.forEach((child) => {
      children.push(child);
      waiting.get(child)?.forEach((item) => children.push(item));
    });
    setChildren(contentGroup, children);
    waiting.clear();
    items.forEach((item) => {
      added.push(item);
      addedRegion = unite(addedRegion, item);
    });
  }

  function clear() {
    if (added.length) {
      added.forEach((item) => {
        removedRegion = unite(removedRegion, item);
      });
      const gone = new Set(added);
      setChildren(contentGroup, contentGroup.children.filter((child) => !gone.has(child)));
      added.forEach((item) => {
        item._parent = null;
        item._index = undefined;
      });
    }
    hidden.forEach((item) => {
      item.visible = true;
      addedRegion = unite(addedRegion, item);
    });
    added = [];
    hidden = [];
    waiting.clear();
    replacements.clear();
  }

  // Draw a recorded piece again (highlighted) in place of the original.
  function replace(key, draw) {
    const piece = base?.replacement(key) || recorder.pieces.get(key);
    if (!piece) return;
    const items = collectContent(draw);
    const place = piece.items.length ? piece.items[piece.items.length - 1] : piece.before;
    piece.items.forEach((item) => {
      if (item.visible) {
        removedRegion = unite(removedRegion, item);
        item.visible = false;
        hidden.push(item);
      }
    });
    insertAfter(place, items);
    replacements.set(key, { before: place, items });
  }

  // Draw extra items at a recorded place.
  function insertAt(anchorKey, draw) {
    if (!recorder.anchors.has(anchorKey)) return;
    insertAfter(recorder.anchors.get(anchorKey), collectContent(draw));
  }

  function takeChangedRegions() {
    const regions = [removedRegion, addedRegion].filter(Boolean);
    removedRegion = null;
    addedRegion = null;
    return regions;
  }

  function replacement(key) {
    return replacements.get(key) || null;
  }

  return { clear, commit, insertAt, replace, replacement, takeChangedRegions };
}
