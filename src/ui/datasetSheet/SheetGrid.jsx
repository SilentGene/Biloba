import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../i18n.jsx";
import { CellTextEditor } from "./CellEditor.jsx";
import { formatClipboardCells, parseClipboardCells } from "../../datasets/sheetClipboard.js";
import { autoFillBottom, cellValue, clearRange, fillDown, fillRange, pasteCells, rangeCells, setCell, withCells } from "../../datasets/sheetEdits.js";
import {
  clampCell, columnOffsets, defaultColumnWidth, normalizeRange, scrollToShow, sheetHeaderHeight, sheetMinColumnWidth,
  sheetRowHeight, sheetRowNumberWidth, visibleColumns, visibleRows
} from "./sheetLayout.js";

// The table editor's grid: only the rows and columns in view are drawn; the row numbers and the
// first column (id) stay at the left, the column names at the top. Spreadsheet keys: arrows, Tab,
// Enter, Home/End, Page Up/Down, F2 or typing to edit, Delete to clear, Ctrl+C/X/V, Ctrl+D, Ctrl+A.
// Undo and redo are the editor's (onUndo / onRedo). One spare row at the end takes new rows.

// The row and column of the cell (or row number, column -1) an element is in.
function cellOfElement(element) {
  const row = element?.closest?.("[data-row]");
  if (!row) return null;
  const cell = element.closest("[data-column]");
  return { row: Number(row.dataset.row), column: cell && row.contains(cell) ? Number(cell.dataset.column) : -1 };
}

// Events from popups put in the page body (choice lists, the color picker) reach the grid through
// React, not through the page: the grid leaves them alone.
function fromPortal(event) {
  return !event.currentTarget.contains(event.target);
}

function cellFromEvent(event) {
  return cellOfElement(event.target);
}

function cellFromPoint(x, y) {
  return cellOfElement(document.elementFromPoint(x, y));
}

const Cell = memo(function Cell({ value, row, column, left, width, frozen, selected, active, handle, editor, renderCell, onHandle }) {
  const classes = ["dataset-sheet-cell"];
  if (frozen) classes.push("dataset-sheet-cell--frozen");
  if (selected) classes.push("is-selected");
  if (active) classes.push("is-active");
  const decorated = renderCell ? renderCell(value, column, row) : null;
  if (decorated?.className) classes.push(decorated.className);
  const style = frozen ? { width, left: sheetRowNumberWidth } : { width, left };
  return (
    <div className={classes.join(" ")} style={style} data-column={column} title={decorated?.title}>
      {editor || decorated?.content || <span className="dataset-sheet-text">{value}</span>}
      {handle && <span className="dataset-sheet-fill-handle" onPointerDown={onHandle} />}
    </div>
  );
});

const SheetRow = memo(function SheetRow({
  row, index, offsets, first, last, selLeft, selRight, active, handle, editor, renderCell, rowMark, onHandle
}) {
  const cells = row?.cells || [];
  const width = (column) => offsets[column + 1] - offsets[column];
  const cell = (column) => (
    <Cell
      key={column}
      value={cells[column] ?? ""}
      row={index}
      column={column}
      left={offsets[column]}
      width={width(column)}
      frozen={column === 0}
      selected={selLeft !== null && column >= selLeft && column <= selRight}
      active={active === column}
      handle={handle === column}
      editor={editor?.column === column ? editor.node : null}
      renderCell={renderCell}
      onHandle={onHandle}
    />
  );
  const columns = [];
  for (let column = Math.max(1, first); column <= last; column += 1) columns.push(cell(column));
  const selectedRow = selLeft !== null;
  return (
    <div className="dataset-sheet-row" style={{ top: index * sheetRowHeight, width: offsets[offsets.length - 1] }} data-row={index}>
      <div className={`dataset-sheet-rownum${selectedRow ? " is-selected" : ""}`} data-column={-1}>
        {rowMark}
        <span>{index + 1}</span>
      </div>
      {offsets.length > 1 && cell(0)}
      {columns}
    </div>
  );
});

/**
 * @param {{
 *   sheet: any, commit: (next: any) => void, onUndo: () => void, onRedo: () => void,
 *   selection: { anchor: { row: number, column: number }, focus: { row: number, column: number } },
 *   setSelection: (selection: any) => void, onNotice?: (text: string, type?: string) => void,
 *   renderCell?: (value: string, column: number, row: number) => any, rowMarks?: any[], editorFor?: (props: any) => any,
 *   onContextMenu?: (event: any, cell: any) => void, columnTitle?: (name: string) => string,
 *   gridRef?: any
 * }} props
 */
export function SheetGrid({
  sheet, commit, onUndo, onRedo, selection, setSelection, onNotice, renderCell, rowMarks, editorFor,
  onContextMenu, columnTitle, gridRef
}) {
  const { t } = useLanguage();
  const scrollRef = useRef(null);
  const [viewport, setViewport] = useState({ top: 0, left: 0, width: 800, height: 400 });
  const [widths, setWidths] = useState({});
  const [editing, setEditing] = useState(null);
  const editingRef = useRef(null);
  editingRef.current = editing;
  const dragRef = useRef(null);
  const revealRef = useRef(false);
  const revealedRef = useRef(null);

  const rowCount = sheet.rows.length + 1;
  const columnCount = sheet.columns.length;
  const columnWidths = useMemo(
    () => sheet.columns.map((name) => widths[name] ?? defaultColumnWidth(sheet.root, name)),
    [sheet.columns, sheet.root, widths]
  );
  const offsets = useMemo(() => columnOffsets(columnWidths), [columnWidths]);
  const range = normalizeRange(selection.anchor, selection.focus);
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const [fillTarget, setFillTarget] = useState(null);
  const rowsInView = visibleRows(viewport.top, viewport.height - sheetHeaderHeight, rowCount);
  const columnsInView = visibleColumns(offsets, viewport.left, viewport.width);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const measure = () => setViewport((current) => ({ ...current, width: element.clientWidth, height: element.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (gridRef) gridRef.current = { focus: () => scrollRef.current?.focus({ preventScroll: true }) };
  }, [gridRef]);

  // Keep the active cell in view after moving it from the keyboard.
  useLayoutEffect(() => {
    // A selection set from outside the grid with reveal: true is brought into view once.
    const outside = selection.reveal && revealedRef.current !== selection;
    if (!revealRef.current && !outside) return;
    revealRef.current = false;
    revealedRef.current = selection;
    const element = scrollRef.current;
    if (!element) return;
    const { top, left } = scrollToShow(selection.focus, {
      scrollTop: element.scrollTop, scrollLeft: element.scrollLeft, width: element.clientWidth, height: element.clientHeight
    }, offsets);
    if (top !== element.scrollTop) element.scrollTop = top;
    if (left !== element.scrollLeft) element.scrollLeft = left;
  });

  const select = useCallback((anchor, focus = anchor, reveal = true) => {
    revealRef.current = reveal;
    setSelection({ anchor: clampCell(anchor, rowCount, columnCount), focus: clampCell(focus, rowCount, columnCount) });
  }, [columnCount, rowCount, setSelection]);

  function focusGrid() {
    scrollRef.current?.focus({ preventScroll: true });
  }

  const startEditing = useCallback((cell, value, mode) => {
    if (cell.column < 0) return;
    const next = { ...cell, value, mode, original: cellValue(sheet, cell.row, cell.column) };
    editingRef.current = next;
    setEditing(next);
  }, [sheet]);

  // move: { row, column } to go to after keeping the value, or null to stay; value: the value to
  // keep, when it is not the one typed (a picked color or choice).
  const finishEditing = useCallback((move, value) => {
    const current = editingRef.current;
    if (!current) return;
    editingRef.current = null;
    setEditing(null);
    const next = value ?? current.value;
    if (next !== current.original) commit((present) => setCell(present, current.row, current.column, next));
    if (move) select({ row: current.row + move.row, column: current.column + move.column });
    focusGrid();
  }, [commit, select]);

  const cancelEditing = useCallback(() => {
    editingRef.current = null;
    setEditing(null);
    focusGrid();
  }, []);

  const setEditingValue = useCallback((value) => {
    if (!editingRef.current) return;
    editingRef.current = { ...editingRef.current, value };
    setEditing(editingRef.current);
  }, []);

  // Clipboard: the browser fires copy/cut/paste at the focused grid (or the page); cells go as
  // tab-separated text, the way spreadsheets read and write them.
  useEffect(() => {
    const inGrid = () => scrollRef.current && scrollRef.current.contains(document.activeElement) && !editing;
    const copy = (event, cut) => {
      if (!inGrid()) return;
      event.preventDefault();
      event.clipboardData?.setData("text/plain", formatClipboardCells(rangeCells(sheet, range)));
      if (cut) commit((present) => clearRange(present, range));
    };
    const onCopy = (event) => copy(event, false);
    const onCut = (event) => copy(event, true);
    const onPaste = (event) => {
      if (!inGrid()) return;
      const text = event.clipboardData?.getData("text/plain");
      if (!text) return;
      event.preventDefault();
      const block = parseClipboardCells(text);
      const single = block.length === 1 && block[0].length === 1;
      if (single && (range.bottom > range.top || range.right > range.left)) {
        const updates = [];
        for (let row = range.top; row <= range.bottom; row += 1) {
          for (let column = range.left; column <= range.right; column += 1) updates.push({ row, column, value: block[0][0] });
        }
        commit((present) => withCells(present, updates));
        return;
      }
      const result = pasteCells(sheet, range.top, range.left, block);
      commit(result.sheet);
      if (result.range) select({ row: result.range.top, column: result.range.left }, { row: result.range.bottom, column: result.range.right }, false);
      const notes = [t("Pasted {count} rows", { count: result.rows })];
      if (result.unknownColumns.length) notes.push(t("Biloba does not read these columns: {columns}", { columns: result.unknownColumns.join(", ") }));
      if (result.clipped) notes.push(t("{count} cells past the last column were left out", { count: result.clipped }));
      onNotice?.(notes.join(" · "), result.unknownColumns.length || result.clipped ? "warning" : "info");
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
    };
  }, [commit, editing, onNotice, range, select, sheet, t]);

  function onKeyDown(event) {
    if (fromPortal(event)) return;
    if (editing) return;
    const primary = event.ctrlKey || event.metaKey;
    const { focus } = selection;
    const move = (row, column) => {
      const next = clampCell({ row: focus.row + row, column: focus.column + column }, rowCount, columnCount);
      if (event.shiftKey) select(selection.anchor, next);
      else select(next);
    };
    const pageRows = Math.max(1, Math.floor((viewport.height - sheetHeaderHeight) / sheetRowHeight) - 1);
    const key = event.key;
    const handled = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (primary && !event.altKey) {
      const lower = key.toLowerCase();
      if (lower === "z") {
        handled();
        if (event.shiftKey) onRedo();
        else onUndo();
      } else if (lower === "y") {
        handled();
        onRedo();
      } else if (lower === "a") {
        handled();
        select({ row: 0, column: 0 }, { row: rowCount - 1, column: columnCount - 1 }, false);
      } else if (lower === "d") {
        handled();
        commit((present) => fillDown(present, range));
      } else if (key === "ArrowUp" || key === "Home") {
        handled();
        if (key === "Home") select({ row: 0, column: 0 });
        else if (event.shiftKey) select(selection.anchor, { row: 0, column: focus.column });
        else select({ row: 0, column: focus.column });
      } else if (key === "ArrowDown" || key === "End") {
        handled();
        if (key === "End") select({ row: rowCount - 1, column: columnCount - 1 });
        else if (event.shiftKey) select(selection.anchor, { row: rowCount - 1, column: focus.column });
        else select({ row: rowCount - 1, column: focus.column });
      } else if (key === "ArrowLeft" || key === "ArrowRight") {
        handled();
        const column = key === "ArrowLeft" ? 0 : columnCount - 1;
        if (event.shiftKey) select(selection.anchor, { row: focus.row, column });
        else select({ row: focus.row, column });
      } else if (lower === "f") {
        handled();
      }
      return;
    }
    switch (key) {
      case "ArrowUp": handled(); move(-1, 0); return;
      case "ArrowDown": handled(); move(1, 0); return;
      case "ArrowLeft": handled(); move(0, -1); return;
      case "ArrowRight": handled(); move(0, 1); return;
      case "PageUp": handled(); move(-pageRows, 0); return;
      case "PageDown": handled(); move(pageRows, 0); return;
      case "Home": handled(); select(event.shiftKey ? selection.anchor : { row: focus.row, column: 0 }, { row: focus.row, column: 0 }); return;
      case "End": handled(); select(event.shiftKey ? selection.anchor : { row: focus.row, column: columnCount - 1 }, { row: focus.row, column: columnCount - 1 }); return;
      case "Tab": handled(); select({ row: focus.row, column: focus.column + (event.shiftKey ? -1 : 1) }); return;
      case "Enter": handled(); select({ row: focus.row + (event.shiftKey ? -1 : 1), column: focus.column }); return;
      case "F2": handled(); startEditing(focus, cellValue(sheet, focus.row, focus.column), "edit"); return;
      case "Delete":
      case "Backspace":
        handled();
        commit((present) => clearRange(present, range));
        return;
      default:
        if (key.length === 1 && !event.altKey) {
          handled();
          select(focus, focus, true);
          startEditing(focus, key, "enter");
        } else if (key === "Process" || event.nativeEvent?.isComposing) {
          // An input method starts: edit, so the rest of the composition goes into the cell.
          select(focus, focus, true);
          startEditing(focus, "", "enter");
        }
    }
  }

  function onPointerDown(event) {
    if (fromPortal(event)) return;
    if (event.button !== 0) return;
    if (event.target.closest(".dataset-sheet-fill-handle, .dataset-sheet-resizer, .dataset-sheet-editor, .dataset-sheet-popup")) return;
    if (editingRef.current) finishEditing(null);
    const header = event.target.closest("[data-header-column]");
    if (header) {
      const column = Number(header.dataset.headerColumn);
      const anchor = event.shiftKey ? { row: 0, column: selection.anchor.column } : { row: 0, column };
      select(anchor, { row: rowCount - 1, column }, false);
      dragRef.current = { kind: "columns", anchor, pointerId: event.pointerId };
    } else {
      const cell = cellFromEvent(event);
      if (!cell) return;
      if (cell.column < 0) {
        const anchor = event.shiftKey ? { row: selection.anchor.row, column: 0 } : { row: cell.row, column: 0 };
        select(anchor, { row: cell.row, column: columnCount - 1 }, false);
        dragRef.current = { kind: "rows", anchor, pointerId: event.pointerId };
      } else {
        const anchor = event.shiftKey ? selection.anchor : cell;
        select(anchor, cell, false);
        dragRef.current = { kind: "cells", anchor, pointerId: event.pointerId };
      }
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    focusGrid();
  }

  // Dragging the fill handle: the selection is repeated down/up or across, whichever way the
  // pointer went further.
  const beginFill = useCallback((event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (editingRef.current) finishEditing(null);
    const source = rangeRef.current;
    dragRef.current = { kind: "fill", source, pointerId: event.pointerId };
    scrollRef.current?.setPointerCapture(event.pointerId);
    setFillTarget(source);
  }, [finishEditing]);

  function fillTargetFor(source, cell) {
    const rowDistance = cell.row > source.bottom ? cell.row - source.bottom : cell.row < source.top ? source.top - cell.row : 0;
    const column = Math.max(0, cell.column);
    const columnDistance = column > source.right ? column - source.right : column < source.left ? source.left - column : 0;
    if (!rowDistance && !columnDistance) return source;
    return rowDistance >= columnDistance
      ? { ...source, top: Math.min(source.top, cell.row), bottom: Math.max(source.bottom, cell.row) }
      : { ...source, left: Math.min(source.left, column), right: Math.max(source.right, column) };
  }

  function applyFill(source, target) {
    if (target.top === source.top && target.bottom === source.bottom && target.left === source.left && target.right === source.right) return;
    commit((present) => fillRange(present, source, target));
    select({ row: target.top, column: target.left }, { row: target.bottom, column: target.right }, false);
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.kind === "fill") {
      const cell = cellFromPoint(event.clientX, event.clientY);
      if (cell) setFillTarget(fillTargetFor(drag.source, cell));
      return;
    }
    if (drag.kind === "columns") {
      const header = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-header-column]");
      if (header) select(drag.anchor, { row: rowCount - 1, column: Number(header.dataset.headerColumn) }, false);
      return;
    }
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (!cell) return;
    if (drag.kind === "rows") select(drag.anchor, { row: cell.row, column: columnCount - 1 }, false);
    else if (cell.column >= 0) select(drag.anchor, cell, false);
  }

  function onPointerUp(event) {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.kind === "fill") {
      if (fillTarget && event.type === "pointerup") applyFill(drag.source, fillTarget);
      setFillTarget(null);
    }
  }

  function onDoubleClick(event) {
    if (fromPortal(event)) return;
    // The pointer is captured by the grid while pressed, so the event's target is the grid: the
    // cell is the one under the pointer.
    const under = document.elementFromPoint(event.clientX, event.clientY);
    if (under?.closest(".dataset-sheet-fill-handle")) {
      // Double-clicking the fill handle fills down as far as the column beside has values.
      const bottom = autoFillBottom(sheet, range.bottom, range.left);
      if (bottom > range.bottom) applyFill(range, { ...range, bottom });
      return;
    }
    const cell = cellOfElement(under);
    if (!cell || cell.column < 0 || under?.closest(".dataset-sheet-editor")) return;
    select(cell, cell, false);
    startEditing(cell, cellValue(sheet, cell.row, cell.column), "edit");
  }

  function onGridContextMenu(event) {
    if (fromPortal(event)) return;
    if (!onContextMenu) return;
    const header = event.target.closest("[data-header-column]");
    const cell = header ? { row: -1, column: Number(header.dataset.headerColumn) } : cellFromEvent(event);
    if (!cell) return;
    event.preventDefault();
    const inside = header
      ? cell.column >= range.left && cell.column <= range.right
      : cell.row >= range.top && cell.row <= range.bottom && (cell.column < 0 || (cell.column >= range.left && cell.column <= range.right));
    if (!inside) {
      if (header) select({ row: 0, column: cell.column }, { row: rowCount - 1, column: cell.column }, false);
      else if (cell.column < 0) select({ row: cell.row, column: 0 }, { row: cell.row, column: columnCount - 1 }, false);
      else select(cell, cell, false);
    }
    onContextMenu(event, cell);
  }

  function beginResize(event, column) {
    event.preventDefault();
    event.stopPropagation();
    const start = event.clientX;
    const name = sheet.columns[column];
    const startWidth = columnWidths[column];
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (moveEvent) => setWidths((current) => ({ ...current, [name]: Math.max(sheetMinColumnWidth, startWidth + moveEvent.clientX - start) }));
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  }

  const editorProps = editing && { editing, setValue: setEditingValue, finish: finishEditing, cancel: cancelEditing };
  const editorNode = editing && (editorFor?.(editorProps) || <CellTextEditor {...editorProps} />);

  const rows = [];
  for (let index = rowsInView.first; index <= rowsInView.last; index += 1) {
    const inRange = index >= range.top && index <= range.bottom;
    const focusRow = selection.focus.row === index;
    rows.push(
      <SheetRow
        key={index}
        row={sheet.rows[index]}
        index={index}
        offsets={offsets}
        first={columnsInView.first}
        last={columnsInView.last}
        selLeft={inRange ? range.left : null}
        selRight={inRange ? range.right : null}
        active={focusRow ? selection.focus.column : null}
        handle={index === range.bottom ? range.right : null}
        editor={editing?.row === index ? { column: editing.column, node: editorNode } : null}
        renderCell={renderCell}
        rowMark={rowMarks?.[index] ?? null}
        onHandle={beginFill}
      />
    );
  }

  const header = [];
  const headerCell = (column) => {
    const name = sheet.columns[column];
    const selected = column >= range.left && column <= range.right;
    return (
      <div
        key={column}
        className={`dataset-sheet-colhead${column === 0 ? " dataset-sheet-colhead--frozen" : ""}${selected ? " is-selected" : ""}`}
        style={column === 0 ? { width: columnWidths[0], left: sheetRowNumberWidth } : { width: columnWidths[column], left: offsets[column] }}
        data-header-column={column}
        title={columnTitle?.(name) || name}
      >
        <span>{name}</span>
        <span className="dataset-sheet-resizer" onPointerDown={(event) => beginResize(event, column)} />
      </div>
    );
  };
  if (columnCount) header.push(headerCell(0));
  for (let column = Math.max(1, columnsInView.first); column <= columnsInView.last; column += 1) header.push(headerCell(column));

  return (
    <div
      ref={scrollRef}
      className="dataset-sheet-grid"
      tabIndex={0}
      role="grid"
      aria-rowcount={rowCount}
      aria-colcount={columnCount}
      onKeyDown={onKeyDown}
      onScroll={(event) => {
        const { scrollTop, scrollLeft } = event.currentTarget;
        setViewport((current) => current.top === scrollTop && current.left === scrollLeft ? current : { ...current, top: scrollTop, left: scrollLeft });
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onContextMenu={onGridContextMenu}
    >
      <div className="dataset-sheet-canvas" style={{ width: offsets[offsets.length - 1], height: sheetHeaderHeight + rowCount * sheetRowHeight }}>
        <div className="dataset-sheet-header" style={{ width: offsets[offsets.length - 1], height: sheetHeaderHeight }}>
          <div className="dataset-sheet-corner" />
          {header}
        </div>
        <div className="dataset-sheet-body" style={{ height: rowCount * sheetRowHeight }}>
          {rows}
          {fillTarget && (
            <div
              className="dataset-sheet-fill-target"
              style={{
                top: fillTarget.top * sheetRowHeight,
                left: offsets[fillTarget.left],
                width: offsets[fillTarget.right + 1] - offsets[fillTarget.left],
                height: (fillTarget.bottom - fillTarget.top + 1) * sheetRowHeight
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
