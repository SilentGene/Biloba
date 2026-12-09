import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { currentSectionKey, easeOutCubic, scrollDuration, targetScrollTop, trailingSpace } from "./scrollMath.js";

const headerGap = 6;

function readStoredScroll(storageKey) {
  try {
    const value = Number(window.localStorage.getItem(storageKey));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function storeScroll(storageKey, value) {
  try {
    window.localStorage.setItem(storageKey, String(Math.round(value)));
  } catch {
    // Remembering the position is a convenience; the panel works without it.
  }
}

// A scrolling list of sections with a rail of buttons that glide each section to the top.
export function useSectionNavigation(keys, { storageKey } = {}) {
  const containerRef = useRef(null);
  const sectionElements = useRef(new Map());
  const animationRef = useRef(null);
  const lockedKeyRef = useRef(null);
  const spyFrameRef = useRef(null);
  const [activeKey, setActiveKey] = useState(keys[0] ?? null);
  const [flashKey, setFlashKey] = useState(null);
  const [spacerHeight, setSpacerHeight] = useState(0);
  const keysRef = useRef(keys);
  keysRef.current = keys;
  const keysSignature = keys.join("|");

  const sectionRef = useCallback((key) => (element) => {
    if (element) sectionElements.current.set(key, element);
    else sectionElements.current.delete(key);
  }, []);

  const sectionOffsets = () => keysRef.current
    .map((key) => {
      const element = sectionElements.current.get(key);
      return element ? { key, top: element.offsetTop } : null;
    })
    .filter(Boolean);

  const stopAnimation = useCallback(() => {
    if (!animationRef.current) return;
    cancelAnimationFrame(animationRef.current.frame);
    animationRef.current = null;
    lockedKeyRef.current = null;
  }, []);

  const flash = (key) => {
    setFlashKey(key);
    // Two frames later the class is removed, so the highlight fades out through the CSS transition.
    requestAnimationFrame(() => requestAnimationFrame(() => setFlashKey((current) => (current === key ? null : current))));
  };

  // `item` (optional) is an element inside the section, such as one dataset's card, to bring to
  // the top instead of the section's header.
  const scrollToSection = useCallback((key, { item } = {}) => {
    const container = containerRef.current;
    const element = sectionElements.current.get(key);
    if (!container || !element) return;
    const targetNow = () => {
      const top = item?.isConnected
        ? item.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop
        : element.offsetTop;
      return targetScrollTop(top, headerGap, container.scrollHeight - container.clientHeight);
    };
    const target = targetNow();
    // Starting from wherever the list is now lets a second click re-aim a scroll in progress.
    const from = container.scrollTop;
    const distance = target - from;
    if (animationRef.current) cancelAnimationFrame(animationRef.current.frame);
    lockedKeyRef.current = key;
    setActiveKey(key);
    const finish = () => {
      animationRef.current = null;
      lockedKeyRef.current = null;
      flash(key);
    };
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || Math.abs(distance) < 1) {
      container.scrollTop = target;
      finish();
      return;
    }
    const duration = scrollDuration(distance);
    const startedAt = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      // Re-aimed every frame: the card above may still be closing (the dataset list is an accordion).
      const goal = item ? targetNow() : target;
      container.scrollTop = from + (goal - from) * easeOutCubic(progress);
      if (progress < 1) animationRef.current = { frame: requestAnimationFrame(step) };
      else finish();
    };
    animationRef.current = { frame: requestAnimationFrame(step) };
  }, []);

  // Any scrolling by the user takes over immediately.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const events = ["wheel", "touchstart", "pointerdown", "keydown"];
    events.forEach((name) => container.addEventListener(name, stopAnimation, { passive: true }));
    return () => events.forEach((name) => container.removeEventListener(name, stopAnimation));
  }, [stopAnimation]);

  // The rail highlight follows manual scrolling; during a jump it stays on the target.
  const onScroll = useCallback(() => {
    if (spyFrameRef.current) return;
    spyFrameRef.current = requestAnimationFrame(() => {
      spyFrameRef.current = null;
      const container = containerRef.current;
      if (!container) return;
      if (storageKey) storeScroll(storageKey, container.scrollTop);
      if (lockedKeyRef.current) return;
      const key = currentSectionKey(sectionOffsets(), container.scrollTop);
      if (key) setActiveKey(key);
    });
  }, [storageKey]);

  // Room after the last section so it, too, can reach the top.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => {
      const lastKey = keysRef.current.at(-1);
      const last = sectionElements.current.get(lastKey);
      setSpacerHeight(last ? trailingSpace(container.clientHeight, last.offsetHeight, headerGap) : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    sectionElements.current.forEach((element) => observer.observe(element));
    measure();
    return () => observer.disconnect();
  }, [keysSignature]);

  // Come back to where the list was last time.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !storageKey) return;
    container.scrollTop = readStoredScroll(storageKey);
    onScroll();
  }, [storageKey, onScroll]);

  useEffect(() => () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current.frame);
    if (spyFrameRef.current) cancelAnimationFrame(spyFrameRef.current);
  }, []);

  return { containerRef, sectionRef, activeKey, flashKey, spacerHeight, scrollToSection, onScroll };
}
