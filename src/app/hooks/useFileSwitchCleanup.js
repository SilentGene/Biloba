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
    setCanvasAlert(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the values listed change, as it did inside App
  }, [activeFileId]);
}
