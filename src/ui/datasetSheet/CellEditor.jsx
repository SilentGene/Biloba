import { useLayoutEffect, useRef } from "react";

const arrowMoves = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 }
};

// The text box over a cell being edited. Enter / Tab keep the value and move on, Esc drops it.
// Started by typing ("enter" mode), the arrow keys also keep the value and move, as in a
// spreadsheet; started with F2 or a double-click ("edit" mode) they move the caret.
export function CellTextEditor({ editing, setValue, finish, cancel, inputProps }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }, []);
  return (
    <input
      ref={ref}
      className="dataset-sheet-editor"
      spellCheck={false}
      value={editing.value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(null)}
      onKeyDown={(event) => cellEditorKeys(event, editing, finish, cancel)}
      {...inputProps}
    />
  );
}

export function cellEditorKeys(event, editing, finish, cancel) {
  event.stopPropagation();
  if (event.nativeEvent?.isComposing) return;
  if (event.key === "Enter") {
    event.preventDefault();
    finish({ row: event.shiftKey ? -1 : 1, column: 0 });
  } else if (event.key === "Tab") {
    event.preventDefault();
    finish({ row: 0, column: event.shiftKey ? -1 : 1 });
  } else if (event.key === "Escape") {
    event.preventDefault();
    cancel();
  } else if (editing.mode === "enter" && arrowMoves[event.key]) {
    event.preventDefault();
    finish(arrowMoves[event.key]);
  }
}
