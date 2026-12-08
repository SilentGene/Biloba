import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Space the drag area between the tools and the window controls keeps (its CSS min-width).
const dragMinWidth = 24;
// Room the More button takes before it has been measured once (button + divider + gaps).
const defaultMoreWidth = 80;

// How many of the last toolbar tools do not fit and go into the More menu.
// keys: the movable tools from left to right; each is drawn with data-overflow-key={key}, and the
// More button with data-overflow-more. Checked before the browser paints whenever the toolbar's
// size, the language or the hidden count changes: while the toolbar overflows (or the drag area is squeezed below its minimum) one more tool is
// hidden; when the next hidden tool would fit again, using its width measured while it was shown,
// it comes back. A new language changes every width, so all tools are shown and measured again.
export function useToolbarOverflow(toolbarRef, keys, language) {
  const [hiddenCount, setHiddenCount] = useState(0);
  const [resizeTick, setResizeTick] = useState(0);
  const advancesRef = useRef(new Map());
  const moreWidthRef = useRef(defaultMoreWidth);
  const languageRef = useRef(language);
  const keysKey = keys.join(" ");

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setResizeTick((tick) => tick + 1));
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [toolbarRef]);

  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    if (languageRef.current !== language) {
      languageRef.current = language;
      advancesRef.current = new Map();
      if (hiddenCount) {
        setHiddenCount(0);
        return;
      }
    }
    // Width each shown tool adds: from the right edge of the tool before it (or of the element
    // before the first one) to its own right edge, so gaps and dividers are included.
    let previousRight = null;
    for (const key of keys) {
      const element = toolbar.querySelector(`[data-overflow-key="${key}"]`);
      if (!element) break;
      const box = element.getBoundingClientRect();
      if (previousRight === null) {
        const before = element.previousElementSibling || element.closest(".toolbar-group")?.previousElementSibling;
        previousRight = before ? before.getBoundingClientRect().right : box.left;
      }
      advancesRef.current.set(key, box.right - previousRight);
      previousRight = box.right;
    }
    const more = toolbar.querySelector("[data-overflow-more]");
    if (more && previousRight !== null) moreWidthRef.current = more.getBoundingClientRect().right - previousRight;

    const drag = toolbar.querySelector(".toolbar-drag-space");
    const slack = (drag ? drag.getBoundingClientRect().width : 0) - dragMinWidth;
    const overflowing = toolbar.scrollWidth > toolbar.clientWidth + 1 || slack < -1;
    if (overflowing) {
      if (hiddenCount < keys.length) setHiddenCount(hiddenCount + 1);
      return;
    }
    if (!hiddenCount) return;
    const nextKey = keys[keys.length - hiddenCount];
    const nextWidth = advancesRef.current.get(nextKey);
    if (nextWidth === undefined) return;
    // Showing the last hidden tool also removes the More button.
    const needed = hiddenCount === 1 ? nextWidth - moreWidthRef.current : nextWidth;
    if (needed <= slack) setHiddenCount(hiddenCount - 1);
    // keys are read through keysKey so a new array with the same tools does not re-run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolbarRef, keysKey, language, hiddenCount, resizeTick]);

  return hiddenCount;
}
