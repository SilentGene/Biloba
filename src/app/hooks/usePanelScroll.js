import { useCallback, useState } from "react";

// Requests for the right-hand panel to bring a section (and optionally one dataset's or legend's
// card in it) into view, for example after a click on the canvas or in the dataset list.
export function usePanelScroll() {
  const [panelScrollRequest, setPanelScrollRequest] = useState(null);

  // `target` is { section, datasetId? , legendId? }; every call scrolls again, even to the same card.
  const requestPanelScroll = useCallback((target) => {
    setPanelScrollRequest({ ...target, id: crypto.randomUUID() });
  }, []);

  return { panelScrollRequest, requestPanelScroll };
}
