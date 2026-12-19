// The value and on-screen length of the scale bar.
//
// A value set by the user (settings.scaleBarValue, or one being typed in the scale bar menu) is
// kept as it is, so the bar grows and shrinks with the zoom. Otherwise the value is one or five
// times a power of ten (…, 0.1, 0.5, 1, 5, 10, …): the largest one whose bar is at most
// `scaleBarMaxPixels` long on screen. Zooming in until the bar would be longer drops the value to
// the next lower step (5 → 1 → 0.5 → 0.1), and the bar to a fifth or a half of that length;
// zooming out does the reverse.

/** Longest the automatic scale bar is drawn on screen, in pixels. */
export const scaleBarMaxPixels = 200;

const tolerance = 1 + 1e-9;

/**
 * @param {{ pixelsPerUnit: number, zoom: number, value?: number | null }} options
 *   `pixelsPerUnit`: drawing pixels per branch length unit at zoom 1; `value`: a fixed value, if any.
 * @returns {{ value: number, length: number }} `length` in screen pixels.
 */
export function scaleBarForZoom({ pixelsPerUnit, zoom, value = null }) {
  const fixed = Number(value);
  const hasFixed = value !== null && Number.isFinite(fixed) && fixed > 0;
  const screenPerUnit = pixelsPerUnit * zoom;
  if (!Number.isFinite(screenPerUnit) || screenPerUnit <= 0) return { value: hasFixed ? fixed : 1, length: 0 };
  if (hasFixed) return { value: fixed, length: fixed * screenPerUnit };
  let exponent = Math.floor(Math.log10(scaleBarMaxPixels / screenPerUnit));
  // log10 can land a hair off at an exact power of ten; keep the bar within the limit.
  if (step(1, exponent) * screenPerUnit > scaleBarMaxPixels * tolerance) exponent -= 1;
  const five = step(5, exponent);
  const auto = five * screenPerUnit <= scaleBarMaxPixels * tolerance ? five : step(1, exponent);
  return { value: auto, length: auto * screenPerUnit };
}

// `digit` × 10^exponent without floating point noise (0.5, not 0.5000000000000001).
function step(digit, exponent) {
  return Number((digit * 10 ** exponent).toPrecision(1));
}
