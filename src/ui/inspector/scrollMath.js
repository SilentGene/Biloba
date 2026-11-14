// Timing and position rules for the inspector's jump-to-section scrolling ("Standard" speed).
export const scrollTiming = { base: 220, perPixel: 0.15, max: 450 };

// Near sections arrive quickly; far ones never take longer than the max.
export function scrollDuration(distance, timing = scrollTiming) {
  return Math.min(timing.max, timing.base + Math.abs(distance) * timing.perPixel);
}

// Starts fast and settles gently.
export function easeOutCubic(progress) {
  const clamped = Math.min(1, Math.max(0, progress));
  return 1 - (1 - clamped) ** 3;
}

// Where scrolling should stop so a section's header sits just below the top edge.
export function targetScrollTop(sectionTop, gap, maxScrollTop) {
  return Math.max(0, Math.min(maxScrollTop, sectionTop - gap));
}

// The section whose header has reached the top edge (the last one that starts at or above it).
export function currentSectionKey(sections, scrollTop, tolerance = 12) {
  let current = sections[0]?.key ?? null;
  for (const section of sections) {
    if (section.top <= scrollTop + tolerance) current = section.key;
  }
  return current;
}

// Blank space after the last section so it can still be scrolled to the top.
export function trailingSpace(viewportHeight, lastSectionHeight, gap) {
  return Math.max(0, viewportHeight - lastSectionHeight - gap);
}
