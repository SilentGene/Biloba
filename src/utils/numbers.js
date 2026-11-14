export function coerceNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function clampNumber(value, min, max, fallback) {
  return Math.max(min, Math.min(max, coerceNumber(value, fallback)));
}

// Math.min / Math.max of an array without spreading it: a spread passes every value as an
// argument, which runs out of stack for big trees and tables (more than about 100,000 values).
// Same results, including Infinity / -Infinity for no values and NaN if any value is NaN.
export function arrayMin(values) {
  let min = Infinity;
  for (const value of values) {
    const number = Number(value);
    if (Number.isNaN(number)) return NaN;
    if (number < min) min = number;
  }
  return min;
}

export function arrayMax(values) {
  let max = -Infinity;
  for (const value of values) {
    const number = Number(value);
    if (Number.isNaN(number)) return NaN;
    if (number > max) max = number;
  }
  return max;
}
