import { useEffect } from "react";

// Only on Windows is the page drawn before its window is shown (src-tauri/src/lib.rs).
const drawnBeforeShown = () => /^win/i.test(navigator.platform);

// The desktop window starts unseen, so that no empty window shows while Biloba starts: ask for it
// once the interface is on the page. An animation frame is too early, the first one takes about
// 50 ms more to be drawn. If no paint is reported, the desktop side shows the window after a while.
export function useShowWindow() {
  useEffect(() => {
    const showWindow = window.biloba?.showWindow;
    if (!showWindow) return undefined;
    const show = () => {
      showWindow().catch((error) => console.error("Could not show the window", error));
    };
    if (!drawnBeforeShown()) {
      show();
      return undefined;
    }
    const observer = new PerformanceObserver((list) => {
      if (!list.getEntriesByName("first-contentful-paint").length) return;
      observer.disconnect();
      show();
    });
    observer.observe({ type: "paint", buffered: true });
    return () => observer.disconnect();
  }, []);
}
