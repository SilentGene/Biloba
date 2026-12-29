import { arrayMax, arrayMin } from "../../utils/numbers.js";
import { itemBounds } from "./itemBounds.js";
// Painting the paper.js scene to the canvas faster than paper's own `view.update()`.
//
// Most of a repaint's cost is paper walking every item, not drawing pixels. So:
// - Items entirely outside the region being painted are skipped.
// - When hovering changes a few items, only the region around them is repainted.
// - While panning or zooming, a bitmap of the tree is moved and scaled instead of repainting. The
//   exact repaint follows once the view has been still for a moment.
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
// From this many branch labels on, they get their own bitmap.
const manyBranchLabels = 2000;

function largestFontSize(item) {
  let size = item.className === "PointText" ? item.fontSize || 0 : 0;
  for (const child of item.children || []) size = Math.max(size, largestFontSize(child));
  return size;
}

/** @param {any} matrix */
function transformRect(matrix, rect) {
  const xs = [];
  const ys = [];
  for (const [x, y] of [[rect.left, rect.top], [rect.right, rect.top], [rect.left, rect.bottom], [rect.right, rect.bottom]]) {
    xs.push(matrix.a * x + matrix.c * y + matrix.tx);
    ys.push(matrix.b * x + matrix.d * y + matrix.ty);
  }
  return { left: arrayMin(xs), top: arrayMin(ys), right: arrayMax(xs), bottom: arrayMax(ys) };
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
 * @param {{ background: any, branchLabels?: any[], contentGroup: any, project: any, scope: any, viewportGroup: any }} options
 */
export function createScenePainter({ background, branchLabels = [], contentGroup, project, scope, viewportGroup }) {
  const view = project.view;
  view.autoUpdate = false;
  const ctx = view.getContext();
  const canvas = ctx.canvas;
  const pixelRatio = view.pixelRatio || 1;
  const width = view.viewSize.width;
  const height = view.viewSize.height;
  const layer = background.parent;
  // How far (content units) an item may draw beyond its bounds: glyphs can overhang the text box.
  const contentPad = 4 + 0.5 * largestFontSize(contentGroup);
  // The bitmap's margin, a whole number of device pixels.
  const margin = Math.round((Math.min(width, height) * 0.25) / 4) * 4;
  const marginPx = Math.round(margin * pixelRatio);
  const cache = document.createElement("canvas");
  cache.width = canvas.width + 2 * marginPx;
  cache.height = canvas.height + 2 * marginPx;
  const cacheCtx = cache.getContext("2d");

  // Drawn by the processor (`willReadFrequently`): each angle and size of a letter is new to the
  // graphics card, which takes several times longer.
  const labelCtx = branchLabels.length >= manyBranchLabels
    ? Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }).getContext("2d", { willReadFrequently: true })
    : null;

  let labelViewport = null;
  let cacheViewport = null;
  let marginReady = false;
  let lastExact = 0;
  let frame = 0;
  let idleTimer = 0;
  let marginTimer = 0;
  let pending = { exact: false, regions: [], view: false };
  let currentViewport = null;

  const overlays = () => layer.children.slice(layer.children.indexOf(viewportGroup) + 1);

  function contentToView() {
    return viewportGroup.matrix.appended(contentGroup.matrix);
  }

  // Draw the project into `target` with only the `only` top-level items and, inside the tree, only
  // the items that may touch `viewRect` (view coordinates) and are the `from`-th to before the
  // `to`-th in the drawing order.
  function drawProject(target, { from = 0, matrix = view.matrix, only, to = Infinity, viewRect = null }) {
    const hidden = [];
    const hide = (item) => {
      if (item._visible) {
        item._visible = false;
        hidden.push(item);
      }
    };
    try {
      layer.children.forEach((item) => {
        if (!only.includes(item)) hide(item);
      });
      if (viewRect && only.includes(viewportGroup)) {
        const area = expandRect(transformRect(contentToView().inverted(), viewRect), contentPad);
        contentGroup.children.forEach((item, index) => {
          if (item._visible && (index < from || index >= to || !intersects(itemBounds(item), area))) hide(item);
        });
      }
      project.draw(target, matrix, pixelRatio);
    } finally {
      hidden.forEach((item) => {
        item._visible = true;
      });
    }
  }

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
    if (!labelCtx) {
      drawProject(ctx, { only: [background, viewportGroup], viewRect });
      return;
    }
    const from = branchLabels[0].index;
    const to = branchLabels[branchLabels.length - 1].index + 1;
    if (!sameViewport(labelViewport, currentViewport)) {
      labelCtx.setTransform(1, 0, 0, 1, 0, 0);
      labelCtx.clearRect(0, 0, canvas.width, canvas.height);
      labelCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      drawProject(labelCtx, { from, only: [viewportGroup], to, viewRect: { left: 0, top: 0, right: width, bottom: height } });
      labelViewport = { ...currentViewport };
    }
    drawProject(ctx, { only: [background, viewportGroup], to: from, viewRect });
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(labelCtx.canvas, area.x, area.y, area.w, area.h, area.x, area.y, area.w, area.h);
    ctx.restore();
    drawProject(ctx, { from: to, only: [viewportGroup], viewRect });
  }

  // Exactly repaint the canvas inside `area` (device pixels), and copy the tree into the bitmap.
  function paintCanvas(area) {
    const viewRect = {
      left: area.x / pixelRatio, top: area.y / pixelRatio,
      right: (area.x + area.w) / pixelRatio, bottom: (area.y + area.h) / pixelRatio
    };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    ctx.clearRect(area.x, area.y, area.w, area.h);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawTree(area, viewRect);
    cacheCtx.save();
    cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
    cacheCtx.clearRect(area.x + marginPx, area.y + marginPx, area.w, area.h);
    cacheCtx.drawImage(canvas, area.x, area.y, area.w, area.h, area.x + marginPx, area.y + marginPx, area.w, area.h);
    cacheCtx.restore();
    drawProject(ctx, { only: overlays() });
    ctx.restore();
  }

  function paintExact(viewport) {
    clearTimeout(idleTimer);
    clearTimeout(marginTimer);
    cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
    cacheCtx.clearRect(0, 0, cache.width, cache.height);
    paintCanvas({ x: 0, y: 0, w: canvas.width, h: canvas.height });
    cacheViewport = { ...viewport };
    marginReady = false;
    lastExact = performance.now();
    marginTimer = setTimeout(paintWholeMargin, marginDelay);
  }

  // Fill the bitmap's margin (offscreen), so a short drag shows the tree instead of background.
  // Four plain rectangles around the middle: a frame-shaped clip made the graphics card take
  // seconds on large trees, and most items lie outside all four.
  function paintMargin() {
    const middleBottom = marginPx + canvas.height;
    const middleRight = marginPx + canvas.width;
    [
      { x: 0, y: 0, w: cache.width, h: marginPx },
      { x: 0, y: middleBottom, w: cache.width, h: marginPx },
      { x: 0, y: marginPx, w: marginPx, h: canvas.height },
      { x: middleRight, y: marginPx, w: marginPx, h: canvas.height }
    ].forEach(paintMarginStrip);
  }

  // `strip` in device pixels of the bitmap.
  function paintMarginStrip({ x, y, w, h }) {
    cacheCtx.save();
    cacheCtx.setTransform(1, 0, 0, 1, 0, 0);
    cacheCtx.beginPath();
    cacheCtx.rect(x, y, w, h);
    cacheCtx.clip();
    cacheCtx.clearRect(x, y, w, h);
    cacheCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawProject(cacheCtx, {
      matrix: new scope.Matrix(1, 0, 0, 1, marginPx / pixelRatio, marginPx / pixelRatio),
      only: [viewportGroup],
      viewRect: {
        left: (x - marginPx) / pixelRatio, top: (y - marginPx) / pixelRatio,
        right: (x + w - marginPx) / pixelRatio, bottom: (y + h - marginPx) / pixelRatio
      }
    });
    cacheCtx.restore();
  }

  function paintWholeMargin() {
    if (!sameViewport(currentViewport, cacheViewport)) return;
    paintMargin();
    marginReady = true;
  }

  // Show the bitmap moved and scaled to `viewport`, with the legends and scale bar on top.
  function presentMoved(viewport) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    drawProject(ctx, { only: [background] });
    const k = viewport.scale / cacheViewport.scale;
    const dx = pixelRatio * (viewport.x - k * cacheViewport.x) - k * marginPx;
    const dy = pixelRatio * (viewport.y - k * cacheViewport.y) - k * marginPx;
    const shown = marginReady ? 0 : marginPx;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, dx, dy);
    ctx.drawImage(cache, shown, shown, cache.width - 2 * shown, cache.height - 2 * shown, shown, shown, cache.width - 2 * shown, cache.height - 2 * shown);
    ctx.restore();
    drawProject(ctx, { only: overlays() });
    const left = dx + k * shown;
    const top = dy + k * shown;
    return left <= 0 && top <= 0 && left + k * (cache.width - 2 * shown) >= canvas.width && top + k * (cache.height - 2 * shown) >= canvas.height;
  }

  function flush() {
    frame = 0;
    const { exact, regions, view: viewChanged } = pending;
    pending = { exact: false, regions: [], view: false };
    const viewport = currentViewport;
    const atCache = sameViewport(viewport, cacheViewport);
    if (exact || !cacheViewport || (regions.length && !atCache)) {
      paintExact(viewport);
      return;
    }
    if (atCache) {
      // Back where the bitmap was painted (or only the scale bar changed): repaint what changed.
      clearTimeout(idleTimer);
      const matrix = contentToView();
      const areas = mergeAreas(regions
        .map((rect) => deviceRect(expandRect(transformRect(matrix, expandRect(rect, contentPad)), 2)))
        .filter(Boolean));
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
        marginTimer = setTimeout(paintWholeMargin, marginDelay);
      }
      if (viewChanged) {
        // The scale bar sits in the corner; repaint the canvas from the bitmap's exact middle.
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(cache, marginPx, marginPx, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        drawProject(ctx, { only: overlays() });
      }
      areas.forEach(paintCanvas);
      return;
    }
    const covers = presentMoved(viewport);
    clearTimeout(idleTimer);
    if (!covers && performance.now() - lastExact > maxStaleWhileMoving) request({ exact: true });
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
      cache.width = 0;
      cache.height = 0;
      if (labelCtx) labelCtx.canvas.width = 0;
    }
  };
}
