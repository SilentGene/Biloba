import { useEffect } from "react";

// Close file-specific dialogs and drags when another file becomes active.
export function useFileSwitchCleanup({
  activeFileId, setCanvasAlert, setDatasetDropTarget, setDatasetEditor, setDraggedDatasetId,
  setStyleDialog, setUnmatchedRowsDialog
}) {
  useEffect(() => {
    setDatasetEditor(null);
    setUnmatchedRowsDialog(null);
    setStyleDialog(null);
    setDraggedDatasetId(null);
    setDatasetDropTarget(null);
    // An error stays: it may name a file that could not be opened together with this one.
    setCanvasAlert((alert) => (alert?.type === "error" ? alert : null));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside App
  }, [activeFileId]);
}
