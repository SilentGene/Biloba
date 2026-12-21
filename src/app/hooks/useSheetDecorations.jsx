import { useCallback } from "react";

// What the table editor window adds to the grid for the dataset it edits: how cells look and are
// edited, the rows' match marks, the live preview and the extra tools.
export function useSheetDecorations() {
  const onSheetChange = useCallback(() => {}, []);
  return { onSheetChange, gridProps: undefined, tools: undefined, toolbarEnd: null, status: null };
}
