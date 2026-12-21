import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Tooltip } from "antd";
import { ListPlus, Redo2, Rows3, Trash2, Undo2 } from "lucide-react";
import { useLanguage } from "../../i18n.jsx";
import { deleteRows, insertRows } from "../../datasets/sheetEdits.js";
import { rowIsEmpty } from "../../datasets/sheetModel.js";
import { normalizeRange } from "./sheetLayout.js";
import { SheetGrid } from "./SheetGrid.jsx";
import { useSheetHistory } from "./useSheetHistory.js";

const start = { row: 0, column: 0 };

function ToolButton({ icon: Icon, label, onClick, disabled, children }) {
  return (
    <Tooltip title={label} mouseEnterDelay={0.5}>
      <Button size="small" icon={<Icon size={14} />} onClick={onClick} disabled={disabled} aria-label={label}>
        {children}
      </Button>
    </Tooltip>
  );
}

// Keys the app would take (undo, open, find, duplicate) stay in the table while it has the focus.
function keepTableKeys(event) {
  if ((event.ctrlKey || event.metaKey) && ["z", "y", "d", "f", "o"].includes(event.key.toLowerCase())) event.stopPropagation();
}

/**
 * The table editor: a toolbar, the grid and a status line. It keeps its own undo history and
 * reports every change with onSheetChange.
 * @param {{ initialSheet: any, onSheetChange: (sheet: any) => void, toolbarEnd?: any, gridProps?: any,
 *   tools?: (api: any) => any, status?: any }} props
 */
export default function DatasetSheetEditor({ initialSheet, onSheetChange, toolbarEnd, gridProps, tools, status }) {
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
  const rowsSelected = range.bottom - range.top + 1;

  return (
    <div className="dataset-sheet" onKeyDown={keepTableKeys}>
      <div className="dataset-sheet-toolbar">
        <ToolButton icon={Undo2} label={t("Undo")} onClick={() => { undo(); focusGrid(); }} disabled={!canUndo} />
        <ToolButton icon={Redo2} label={t("Redo")} onClick={() => { redo(); focusGrid(); }} disabled={!canRedo} />
        <span className="dataset-sheet-toolbar-gap" />
        <ToolButton icon={ListPlus} label={t("Add row")} onClick={addRow}>{t("Add row")}</ToolButton>
        <ToolButton icon={Rows3} label={t("Insert rows above")} onClick={insertAbove} />
        <ToolButton
          icon={Trash2}
          label={rowsSelected > 1 ? t("Delete {count} rows", { count: rowsSelected }) : t("Delete row")}
          onClick={removeRows}
          disabled={range.top >= sheet.rows.length}
        />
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
        {...(typeof gridProps === "function" ? gridProps(api) : gridProps)}
      />
      <div className="dataset-sheet-status">
        <span>{t("{rows} rows × {columns} columns", { rows: rowsWithData, columns: sheet.columns.length })}</span>
        {status}
        {notice && <span className={`dataset-sheet-notice dataset-sheet-notice--${notice.type}`} role="status">{notice.text}</span>}
      </div>
    </div>
  );
}
