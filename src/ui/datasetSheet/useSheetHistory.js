import { useCallback, useState } from "react";

const historyLimit = 200;

// The table editor's own undo and redo: every change is a new sheet (sheets are never changed in
// place), so a step is the sheet before it.
export function useSheetHistory(initialSheet) {
  const [history, setHistory] = useState(() => ({ past: [], present: initialSheet, future: [] }));

  const commit = useCallback((next) => {
    setHistory((current) => {
      const value = typeof next === "function" ? next(current.present) : next;
      if (!value || value === current.present) return current;
      return { past: [...current.past, current.present].slice(-historyLimit), present: value, future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((current) => current.past.length
      ? { past: current.past.slice(0, -1), present: current.past[current.past.length - 1], future: [current.present, ...current.future] }
      : current);
  }, []);

  const redo = useCallback(() => {
    setHistory((current) => current.future.length
      ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) }
      : current);
  }, []);

  const reset = useCallback((sheet) => setHistory({ past: [], present: sheet, future: [] }), []);

  return {
    sheet: history.present,
    commit,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0
  };
}
