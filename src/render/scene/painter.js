import { paintItems } from "../canvas/paint.js";
import { Matrix, PointText } from "../canvas/shapes.js";
import { itemBounds } from "./itemBounds.js";

// Painting the scene to the canvas, as little of it as needed:
// - Items entirely outside the region being painted are skipped.
// - When hovering changes a few items, only the region around them is repainted.
// - While panning or zooming, trees that repaint fast enough are repainted for every frame. For the
//   others a bitmap of the tree is moved and scaled instead. Their exact repaint follows once the
//   view has been still for a moment; on large trees tile by tile over several frames, so the app
//   answers meanwhile and a new movement interrupts it.
//
// Exact paints always happen on the visible canvas: an offscreen canvas antialiases text slightly
// differently. The bitmap's middle is a copy of the canvas (before legends and the scale bar);
// its margin, only seen mid-drag, is filled in offscreen while idle.
//
// Thousands of rotated branch labels are the slowest thing to draw and hovering never changes them,
// so on large trees they are drawn into a bitmap of their own, once per view, and copied from there.

const idleDelay = 140;
const marginDelay = 250;
const maxStaleWhileMoving = 400;
// Above this share of the canvas, a hover change repaints the whole canvas instead of regions.
const largeChange = 0.5;
// From this many items on, the exact repaint after a movement is done in tiles, so many each way.
const manyItems = 10000;
const tilesPerSide = 6;
// How long painting may take in a frame (ms) while the app should answer.
const framePaintTime = 10;
// From this many branch labels on, they get their own bitmap.
const manyBranchLabels = 2000;

function largestFontSize(item) {
  let size = item instanceof PointText ? item.fontSize || 0 : 0;
  for (const child of item.children || []) size = Math.max(size, largestFontSize(child));
  return size;
}

function expandRect(rect, by) {
  return { left: rect.left - by, top: rect.top - by, right: rect.right + by, bottom: rect.bottom + by };
}

function intersects(a, b) {
  return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom;
}

// Merge overlapping device-pixel rectangles.
function mergeAreas(areas) {
  const merged = [];
  for (let area of areas) {
    for (let index = merged.length - 1; index >= 0; index -= 1) {
      const other = merged[index];
      if (area.x <= other.x + other.w && other.x <= area.x + area.w && area.y <= other.y + other.h && other.y <= area.y + area.h) {
        const x = Math.min(area.x, other.x);
        const y = Math.min(area.y, other.y);
        area = { x, y, w: Math.max(area.x + area.w, other.x + other.w) - x, h: Math.max(area.y + area.h, other.y + other.h) - y };
        merged.splice(index, 1);
        index = merged.length;
      }
    }
    merged.push(area);
  }
  return merged;
}

const sameViewport = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y && a.scale === b.scale);

/**
 * @param {{ background: any, branchLabels?: any[], canvas: HTMLCanvasElement, contentGroup: any, height: number, layer: any, pixelRatio: number, viewportGroup: any, width: number }} options
 *   width, height: of the canvas, in the units of the scene; pixelRatio: its pixels per unit.
 */
export function createScenePainter({ background, branchLabels = [], canvas, contentGroup, height, layer, pixelRatio, viewportGroup, width }) {
  const ctx = canvas.getContext("2d");
  const toPixels = new Matrix(pixelRatio, 0, 0, pixelRatio);
  // How far (content units) an item may draw beyond its bounds: glyphs can overhang the text box.
  const contentPad = 4 + 0.5 * largestFontSize(contentGroup);
  // The bitmap's margin, a whole number of device pixels.
  const margin = Math.round((Math.min(width, height) * 0.25) / 4) * 4;
  const marginPx = Math.round(margin * pixelRatio);
  const createCache = () => {
    const bitmap = document.createElement("canvas");
    bitmap.width = canvas.width + 2 * marginPx;
    bitmap.height = canvas.height + 2 * marginPx;
    return bitmap.getContext("2d");
  };
  let cacheCtx = createCache();
  // The one the tiles go to, until all are painted.
  let nextCacheCtx = null;

  // Drawn by the processor (`willReadFrequently`): each angle and size of a letter is new to the
  // graphics card, which takes several times longer.
  const labelCtx = branchLabels.length >= manyBranchLabels
    ? Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }).getContext("2d", { willReadFrequently: true })
    : null;

  let labelViewport = null;
  let cacheViewport = null;
  let marginReady = false;
  let lastExact = 0;
  // How long the last whole repaints took (ms). A new scale needs new glyphs, so turned text makes
  // zooming many times slower than panning.
  let panCost = Infinity;
  let zoomCost = 0;
  /** @type {{ painted: any[], waiting: any[] } | null} */
  let tiles = null;
  // The highlight changed since the bitmap was painted.
  let cacheOutdated = false;
  const inTiles = contentGroup.children.length >= manyItems;
  let frame = 0;
  let idleTimer = 0;
  let marginTimer = 0;
  let pending = { exact: false, regions: [], view: false };
  let currentViewport = null;

  const overlays = () => layer.children.slice(layer.children.indexOf(viewportGroup) + 1);

  function contentToView() {
    return viewportGroup.matrix.appended(contentGroup.matrix);
  }

  // Draw items of the tree into `target`: those that may touch `viewRect` (view coordinates) and are
  // the `from`-th to before the `to`-th in the drawing order.
  function drawContent(target, viewRect, { from = 0, matrix = toPixels, to = contentGroup.children.length } = {}) {
    const content = contentToView();
    const area = expandRect(content.inverted().applyToBox(viewRect), contentPad);
    const items = [];
    for (let index = from; index < to; index += 1) {
      const item = contentGroup.children[index];
      if (item.visible && intersects(itemBounds(item), area)) items.push(item);
    }
    paintItems(target, items, matrix.appended(content));
  }

  const drawOverlays = () => paintItems(ctx, overlays(), toPixels);
  const drawBackground = () => paintItems(ctx, [background], toPixels);

  // Device-pixel rectangle of the canvas covering `rect` (view coordinates).
  function deviceRect(rect) {
    const x = Math.max(0, Math.floor(rect.left * pixelRatio));
    const y = Math.max(0, Math.floor(rect.top * pixelRatio));
    const right = Math.min(canvas.width, Math.ceil(rect.right * pixelRatio));
    const bottom = Math.min(canvas.height, Math.ceil(rect.bottom * pixelRatio));
    return right > x && bottom > y ? { x, y, w: right - x, h: bottom - y } : null;
  }

  // Draw the tree inside `viewRect`, the branch labels from their bitmap if they have one.
  function drawTree(area, viewRect) {
    drawBackground();
    if (!labelCtx) {
      drawContent(ctx, viewRect);
      return;
    }
    // The labels stay in one run: hovering only adds and hides items around them.
    const from = contentGroup.children.indexOf(branchLabels[0]);
    const to = contentGroup.children.indexOf(branchLabels[branchLabels.length - 1]) + 1;
    if (!sameViewport(labelViewport, currentViewport)) {
      labelCtx.save();
      clipTo(labelCtx, area);
      drawContent(labelCtx, viewRect, { from, to });
      labelCtx.restore();
    }
    drawContent(ctx, viewRect, { to: from });
    ctx.drawImage(labelCtx.canvas, area.x, area.y, area.w, area.h, area.x, area.y, area.w, area.h);
    drawContent(ctx, viewRect, { from: to });
  }

  // Empty `area` (device pixels) and keep to it.
  function clipTo(target, { x, y, w, h }) {
    target.beginPath();
    target.rect(x, y, w, h);
    target.clip();
    target.clearRect(x, y, w, h);
  }

  // Exactly repaint the canvas inside `area` (device pixels), and copy the tree into the bitmap.
  function paintCanvas(area, copyCtx = cacheCtx) {
    const viewRect = {
      left: area.x / pixelRatio, top: area.y / pixelRatio,
      right: (area.x + area.w) / pixelRatio, bottom: (area.y + area.h) / pixelRatio
    };
    ctx.save();
    clipTo(ctx, area);
    drawTree(area, viewRect);
    copyCtx.clearRect(area.x + marginPx, area.y + marginPx, area.w, area.h);
    copyCtx.drawImage(canvas, area.x, area.y, area.w, area.h, area.x + marginPx, area.y + marginPx, area.w, area.h);
    drawOverlays();
    ctx.restore();
  }

  function paintExact(viewport) {
    clearTimeout(idleTimer);
    clearTimeout(marginTimer);
    tiles = null;
    const zoomed = viewport.scale !== cacheViewport?.scale;
    const start = performance.now();
    cacheCtx.clearRect(0, 0, cacheCtx.canvas.width, cacheCtx.canvas.height);
    paintCanvas({ x: 0, y: 0, w: canvas.width, h: canvas.height });
    const cost = performance.now() - start;
    // Slowly forgotten: back at a scale whose glyphs are still there, a repaint is misleadingly fast.
    if (zoomed) zoomCost = Math.max(cost, zoomCost / 2);
    panCost = zoomed ? Math.min(panCost, cost) : cost;
    painted(viewport);
  }

  // The canvas and the middle of the bitmap show the tree exactly at `viewport`.
  function painted(viewport) {
    cacheViewport = { ...viewport };
    labelViewport = cacheViewport;
    cacheOutdated = false;
    marginReady = false;
    lastExact = performance.now();
    marginTimer = setTimeout(paintMargin, marginDelay);
  }

  // Start an exact repaint in tiles, from the middle out, over the moved bitmap on the canvas.
  function startTiles() {
    clearTimeout(idleTimer);
    clearTimeout(marginTimer);
    labelViewport = null;
    nextCacheCtx ??= createCache();
    nextCacheCtx.clearRect(0, 0, nextCacheCtx.canvas.width, nextCacheCtx.canvas.height);
    const edges = (size) => Array.from({ length: tilesPerSide + 1 }, (_, index) => Math.round((size * index) / tilesPerSide));
    const xs = edges(canvas.width);
    const ys = edges(canvas.height);
    const waiting = ys.slice(1).flatMap((bottom, row) => xs.slice(1).map((right, column) => (
      { x: xs[column], y: ys[row], w: right - xs[column], h: bottom - ys[row] }
    )));
    const fromMiddle = ({ x, y, w, h }) => Math.hypot(x + w / 2 - canvas.width / 2, y + h / 2 - canvas.height / 2);
    waiting.sort((a, b) => fromMiddle(a) - fromMiddle(b));
    tiles = { painted: [], waiting };
  }

  function paintNextTiles() {
    const start = performance.now();
    while (tiles.waiting.length && performance.now() - start < framePaintTime) {
      const tile = tiles.waiting.shift();
      paintCanvas(tile, nextCacheCtx);
      tiles.painted.push(tile);
    }
    if (tiles.waiting.length) {
      request();
      return;
    }
    tiles = null;
    [cacheCtx, nextCacheCtx] = [nextCacheCtx, cacheCtx];
    painted(currentViewport);
  }

  // Paint the tiles again that touch these device-pixel rectangles.
  function repeatTiles(areas) {
    const touched = (tile) => areas.some((area) => area.x < tile.x + tile.w && tile.x < area.x + area.w
      && area.y < tile.y + tile.h && tile.y < area.y + area.h);
    tiles.waiting.push(...tiles.painted.filter(touched));
    tiles.painted = tiles.painted.filter((tile) => !touched(tile));
  }

  // Fill the bitmap's margin (offscreen), so a short drag shows the tree instead of background.
  // Four plain rectangles around the middle: a frame-shaped clip made the graphics card take
  // seconds on large trees, and most items lie outside all four. One after another, so that the
  // app can answer in between.
  function paintMargin(step = 0) {
    if (tiles || !sameViewport(currentViewport, cacheViewport)) return;
    const middleBottom = marginPx + canvas.height;
    const middleRight = marginPx + canvas.width;
    const strips = [
      { x: 0, y: 0, w: cacheCtx.canvas.width, h: marginPx },
      { x: 0, y: middleBottom, w: cacheCtx.canvas.width, h: marginPx },
      { x: 0, y: marginPx, w: marginPx, h: canvas.height },
      { x: middleRight, y: marginPx, w: marginPx, h: canvas.height }
    ];
    paintMarginStrip(strips[step]);
    if (step + 1 < strips.length) marginTimer = setTimeout(paintMargin, 0, step + 1);
    else marginReady = true;
  }

  // `strip` in device pixels of the bitmap.
  function paintMarginStrip({ x, y, w, h }) {
    cacheCtx.save();
    clipTo(cacheCtx, { x, y, w, h });
    drawContent(cacheCtx, {
      left: (x - marginPx) / pixelRatio, top: (y - marginPx) / pixelRatio,
      right: (x + w - marginPx) / pixelRatio, bottom: (y + h - marginPx) / pixelRatio
    }, { matrix: Matrix.translation(marginPx, marginPx).appended(toPixels) });
    cacheCtx.restore();
  }

  // Show the bitmap moved and scaled to `viewport`, with the legends and scale bar on top.
  function presentMoved(viewport) {
    const cache = cacheCtx.canvas;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    const k = viewport.scale / cacheViewport.scale;
    const dx = pixelRatio * (viewport.x - k * cacheViewport.x) - k * marginPx;
    const dy = pixelRatio * (viewport.y - k * cacheViewport.y) - k * marginPx;
    const shown = marginReady ? 0 : marginPx;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, dx, dy);
    ctx.drawImage(cache, shown, shown, cache.width - 2 * shown, cache.height - 2 * shown, shown, shown, cache.width - 2 * shown, cache.height - 2 * shown);
    ctx.restore();
    drawOverlays();
    const left = dx + k * shown;
    const top = dy + k * shown;
    return left <= 0 && top <= 0 && left + k * (cache.width - 2 * shown) >= canvas.width && top + k * (cache.height - 2 * shown) >= canvas.height;
  }

  function flush() {
    frame = 0;
    const { exact, regions, view: viewChanged } = pending;
    pending = { exact: false, regions: [], view: false };
    const viewport = currentViewport;
    const changedAreas = () => {
      const matrix = contentToView();
      return regions
        .map((rect) => deviceRect(expandRect(matrix.applyToBox(expandRect(rect, contentPad)), 2)))
        .filter(Boolean);
    };
    if (tiles && !exact && !viewChanged) {
      if (regions.length) {
        repeatTiles(changedAreas());
        cacheOutdated = true;
      }
      paintNextTiles();
      return;
    }
    // Interrupted: the bitmap still shows the tree as it was before the tiles.
    tiles = null;
    const atCache = sameViewport(viewport, cacheViewport) && !cacheOutdated;
    if ((exact || regions.length) && cacheViewport && !atCache && inTiles) {
      cacheOutdated ||= regions.length > 0;
      presentMoved(viewport);
      startTiles();
      paintNextTiles();
      return;
    }
    if (exact || !cacheViewport || (regions.length && !atCache)) {
      paintExact(viewport);
      return;
    }
    if (atCache) {
      // Back where the bitmap was painted (or only the scale bar changed): repaint what changed.
      clearTimeout(idleTimer);
      const areas = mergeAreas(changedAreas());
      const changedArea = areas.reduce((sum, area) => sum + area.w * area.h, 0);
      if (changedArea >= canvas.width * canvas.height * largeChange) {
        // Most of the canvas changed: one whole repaint is cheaper (and needs no clipping).
        paintExact(viewport);
        return;
      }
      if (regions.length) {
        // The margin may show the old highlight now; refresh it when idle.
        marginReady = false;
        clearTimeout(marginTimer);
        marginTimer = setTimeout(paintMargin, marginDelay);
      }
      if (viewChanged) {
        // The scale bar sits in the corner; repaint the canvas from the bitmap's exact middle.
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(cacheCtx.canvas, marginPx, marginPx, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        drawOverlays();
      }
      areas.forEach((area) => paintCanvas(area));
      return;
    }
    const cost = viewport.scale === cacheViewport.scale ? panCost : zoomCost;
    if (!inTiles && cost <= framePaintTime) {
      paintExact(viewport);
      return;
    }
    const covers = presentMoved(viewport);
    clearTimeout(idleTimer);
    if (!covers && !inTiles && performance.now() - lastExact > maxStaleWhileMoving) request({ exact: true });
    else idleTimer = setTimeout(() => request({ exact: true }), idleDelay);
  }

  function request({ exact = false, regions = [], view: viewChanged = false } = {}) {
    pending.exact ||= exact;
    pending.regions.push(...regions);
    pending.view ||= viewChanged;
    if (!frame) frame = requestAnimationFrame(flush);
  }

  return {
    // Paint everything now (the first paint after building the scene).
    paintNow(viewport) {
      currentViewport = { ...viewport };
      cancelAnimationFrame(frame);
      frame = 0;
      pending = { exact: false, regions: [], view: false };
      paintExact(currentViewport);
    },
    // The view moved or the scale bar changed.
    viewChanged(viewport) {
      currentViewport = { ...viewport };
      request({ view: true });
    },
    // Items inside these rectangles (content coordinates) changed.
    regionsChanged(regions) {
      if (regions.length) request({ regions });
    },
    dispose() {
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      clearTimeout(marginTimer);
      cacheCtx.canvas.width = 0;
      if (nextCacheCtx) nextCacheCtx.canvas.width = 0;
      if (labelCtx) labelCtx.canvas.width = 0;
    }
  };
}
