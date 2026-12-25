import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Tooltip } from "antd";
import { Redo2, Undo2 } from "lucide-react";
import { useLanguage } from "../../i18n.jsx";
import { deleteRows, insertRows } from "../../datasets/sheetEdits.js";
import { rowIsEmpty } from "../../datasets/sheetModel.js";
import { normalizeRange } from "./sheetLayout.js";
import { SheetGrid } from "./SheetGrid.jsx";
import { useSheetHistory } from "./useSheetHistory.js";
import { useCellKinds } from "./cellKinds.jsx";
import { AddColumnButton, ColorByValueButton, ColorByValueDialog, GoToRowButton, RenameColumnDialog, useSheetContextMenu } from "./SheetMenus.jsx";
import { RowAppendIcon, RowDeleteIcon, RowInsertAboveIcon } from "./sheetIcons.jsx";

const start = { row: 0, column: 0 };

// A toolbar button: an icon, with its name beside it when `showLabel`, else in its tooltip.
function ToolButton({ icon, label, onClick, disabled, showLabel = false, danger = false }) {
  return (
    <Tooltip title={label} mouseEnterDelay={0.5}>
      <Button
        type="text"
        size="small"
        className={`dataset-sheet-tool${danger ? " dataset-sheet-tool--danger" : ""}`}
        icon={icon}
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
      >
        {showLabel ? label : null}
      </Button>
    </Tooltip>
  );
}

const ToolDivider = () => <span className="dataset-sheet-toolbar-divider" aria-hidden="true" />;

// Keys the app would take (undo, open, find, duplicate) stay in the table while it has the focus.
function keepTableKeys(event) {
  if ((event.ctrlKey || event.metaKey) && ["z", "y", "d", "f", "o"].includes(event.key.toLowerCase())) event.stopPropagation();
}

/**
 * The table editor: a toolbar, the grid and a status line. It keeps its own undo history and
 * reports every change with onSheetChange.
 * @param {{ initialSheet: any, onSheetChange: (sheet: any) => void, toolbarEnd?: any, gridProps?: any,
 *   tools?: (api: any) => any, status?: any, tipNames?: string[] }} props
 */
export default function DatasetSheetEditor({ initialSheet, onSheetChange, toolbarEnd, gridProps, tools, status, tipNames }) {
  const { t } = useLanguage();
  const history = useSheetHistory(initialSheet);
  const { sheet, commit, undo, redo, canUndo, canRedo } = history;
  const [selection, setSelection] = useState({ anchor: start, focus: start });
  const [notice, setNotice] = useState(null);
  const gridRef = useRef(null);
  const range = normalizeRange(selection.anchor, selection.focus);

  const onChangeRef = useRef(onSheetChange);
  onChangeRef.current = onSheetChange;
  useEffect(() => {
    onChangeRef.current(sheet);
  }, [sheet]);

  const showNotice = useCallback((text, type = "info") => setNotice(text ? { text, type } : null), []);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const cells = useCellKinds(sheet, { tipNames });

  // Selects the next cell with an issue of this level after the active one (wrapping round).
  function goToIssue(level) {
    const list = cells.issues.filter((issue) => issue.level === level);
    if (!list.length) return;
    const { row, column } = selection.focus;
    const next = list.find((issue) => issue.row > row || (issue.row === row && issue.column > column)) || list[0];
    const cell = { row: next.row, column: next.column };
    setSelection({ anchor: cell, focus: cell, reveal: true });
    showNotice(next.message, next.level === "error" ? "error" : "warning");
    focusGrid();
  }

  const rowsWithData = useMemo(() => sheet.rows.filter((row) => !rowIsEmpty(row)).length, [sheet.rows]);
  const focusGrid = () => gridRef.current?.focus();

  function addRow() {
    let at = sheet.rows.length;
    while (at > 0 && rowIsEmpty(sheet.rows[at - 1])) at -= 1;
    if (at === sheet.rows.length) commit(insertRows(sheet, at, 1));
    setSelection({ anchor: { row: at, column: 0 }, focus: { row: at, column: 0 } });
    focusGrid();
  }

  function insertAbove() {
    commit(insertRows(sheet, range.top, range.bottom - range.top + 1));
    focusGrid();
  }

  function removeRows() {
    commit(deleteRows(sheet, range.top, range.bottom));
    const row = Math.min(range.top, sheet.rows.length - (range.bottom - range.top + 1));
    setSelection({ anchor: { row: Math.max(0, row), column: range.left }, focus: { row: Math.max(0, row), column: range.left } });
    focusGrid();
  }

  const api = { sheet, commit, selection, setSelection, range, showNotice, focusGrid };
  const [colorOpen, setColorOpen] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [goToOpen, setGoToOpen] = useState(false);
  const { onContextMenu, menuNode } = useSheetContextMenu(api, { onColorByValue: () => setColorOpen(true), onRename: setRenaming });
  const rowsSelected = range.bottom - range.top + 1;

  function onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "g") {
      event.preventDefault();
      event.stopPropagation();
      if (sheet.rows.length) setGoToOpen(true);
      return;
    }
    keepTableKeys(event);
  }

  return (
    <div className="dataset-sheet" onKeyDown={onKeyDown}>
      <div className="dataset-sheet-toolbar" role="toolbar">
        <ToolButton icon={<Undo2 size={16} strokeWidth={1.8} />} label={t("Undo")} onClick={() => { undo(); focusGrid(); }} disabled={!canUndo} />
        <ToolButton icon={<Redo2 size={16} strokeWidth={1.8} />} label={t("Redo")} onClick={() => { redo(); focusGrid(); }} disabled={!canRedo} />
        <ToolDivider />
        <ToolButton icon={<RowAppendIcon />} label={t("Add row")} showLabel onClick={addRow} />
        <ToolButton icon={<RowInsertAboveIcon />} label={t("Insert rows above")} onClick={insertAbove} />
        <ToolButton
          icon={<RowDeleteIcon />}
          label={rowsSelected > 1 ? t("Delete {count} rows", { count: rowsSelected }) : t("Delete row")}
          onClick={removeRows}
          disabled={range.top >= sheet.rows.length}
          danger
        />
        <ToolDivider />
        <AddColumnButton api={api} />
        <ColorByValueButton api={api} onOpen={() => setColorOpen(true)} />
        {tools?.(api)}
        <span className="dataset-sheet-toolbar-end">{toolbarEnd}</span>
      </div>
      <SheetGrid
        sheet={sheet}
        commit={commit}
        onUndo={undo}
        onRedo={redo}
        selection={selection}
        setSelection={setSelection}
        onNotice={showNotice}
        gridRef={gridRef}
        renderCell={cells.renderCell}
        editorFor={cells.editorFor}
        columnTitle={cells.columnTitle}
        onContextMenu={onContextMenu}
        {...(typeof gridProps === "function" ? gridProps(api) : gridProps)}
      />
      {menuNode}
      <ColorByValueDialog open={colorOpen} api={api} onClose={() => setColorOpen(false)} />
      <RenameColumnDialog column={renaming} api={api} onClose={() => setRenaming(null)} />
      <div className="dataset-sheet-status">
        <span>{t("{rows} rows × {columns} columns", { rows: rowsWithData, columns: sheet.columns.length })}</span>
        <GoToRowButton api={api} open={goToOpen} onOpenChange={setGoToOpen} />
        {cells.errors > 0 && (
          <button type="button" className="dataset-sheet-status-error" onClick={() => goToIssue("error")}>
            {cells.errors === 1 ? t("1 error") : t("{count} errors", { count: cells.errors })}
          </button>
        )}
        {cells.warnings > 0 && (
          <button type="button" className="dataset-sheet-status-warning" onClick={() => goToIssue("warning")}>
            {cells.warnings === 1 ? t("1 warning") : t("{count} warnings", { count: cells.warnings })}
          </button>
        )}
        {status}
        {notice && <span className={`dataset-sheet-notice dataset-sheet-notice--${notice.type}`} role="status">{notice.text}</span>}
      </div>
    </div>
  );
}
