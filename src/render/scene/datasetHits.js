// Which dataset track drew what, so a click on a strip, heatmap cell, bar, binary symbol or
// alignment can name its dataset. Items are recorded as they are added to the content group and
// tested against the click point in content coordinates (the painter hides items outside the
// repainted area, so paper's own hitTest, which skips hidden items, is not used).

/** @param {any} contentGroup */
export function createDatasetHitIndex(contentGroup) {
  /** @type {{ datasetId: string, items: any[] }[]} */
  const entries = [];

  /** Draws one dataset and remembers the items it added. */
  function mark(dataset, draw) {
    const start = contentGroup.children.length;
    const result = draw();
    const items = contentGroup.children.slice(start);
    if (items.length) entries.push({ datasetId: dataset.id, items });
    return result;
  }

  /**
   * The id of the topmost dataset drawn at a canvas point, or null.
   * @param {number[]} viewPoint Point in canvas (view) coordinates.
   * @param {number} tolerance In content units.
   */
  function datasetAt(viewPoint, tolerance) {
    if (!entries.length) return null;
    const point = contentGroup.globalToLocal(viewPoint);
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const { datasetId, items } = entries[index];
      for (let itemIndex = items.length - 1; itemIndex >= 0; itemIndex -= 1) {
        if (itemHit(items[itemIndex], point, tolerance)) return datasetId;
      }
    }
    return null;
  }

  return { datasetAt, mark };
}

function itemHit(item, point, tolerance) {
  if (!item || item.opacity === 0) return false;
  const strokeWidth = item.strokeColor ? Number(item.strokeWidth) || 0 : 0;
  const pad = tolerance + strokeWidth / 2;
  const bounds = item.bounds;
  if (point.x < bounds.left - pad || point.x > bounds.right + pad
    || point.y < bounds.top - pad || point.y > bounds.bottom + pad) return false;
  const className = item.className;
  if (className !== "Path" && className !== "CompoundPath") {
    if (className === "Group") return item.children.some((child) => itemHit(child, point, tolerance));
    // Text, rasters and other items: their box is close enough.
    return true;
  }
  if (item.fillColor && item.closed !== false && item.contains(point)) return true;
  if (strokeWidth > 0 || !item.fillColor) {
    const nearest = item.getNearestPoint(point);
    if (nearest && nearest.getDistance(point) <= pad) return true;
  }
  return false;
}
