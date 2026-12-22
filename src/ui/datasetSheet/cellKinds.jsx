import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ColorPicker } from "../ColorPicker.jsx";
import { useLanguage } from "../../i18n.jsx";
import { datasetGuideText } from "../datasetGuide/guideContent.js";
import { isSheetColor, sheetCellIssue, sheetColumn } from "../../datasets/columnSchema.js";
import { idColumnIndex } from "../../datasets/sheetEdits.js";
import { rowIsEmpty } from "../../datasets/sheetModel.js";
import { cellEditorKeys } from "./CellEditor.jsx";

// How the table editor shows and edits each kind of column (datasets/columnSchema.js): colors get a
// swatch and the color picker, choices a list to pick from, numbers are right-aligned, the id column
// offers the tree's tip names; every cell is checked as the dataset reader would check it.

const boolChoices = ["true", "false"];
const maxSuggestions = 60;

function choicesFor(column, tipNames) {
  if (!column) return null;
  if (column.kind === "enum") return column.values;
  if (column.kind === "bool") return boolChoices;
  if (column.kind === "id" && tipNames?.length) return tipNames;
  return null;
}

// Suggestions for the text typed so far: starts-with first, then contains; all choices when empty
// or when the text is already one of them (opening a filled cell lists the other choices).
function suggestions(choices, text) {
  const query = text.trim().toLowerCase();
  if (!query || choices.some((choice) => choice.toLowerCase() === query)) return choices.slice(0, maxSuggestions);
  const starts = [];
  const contains = [];
  for (const choice of choices) {
    const lower = choice.toLowerCase();
    if (lower.startsWith(query)) starts.push(choice);
    else if (lower.includes(query)) contains.push(choice);
    if (starts.length >= maxSuggestions) break;
  }
  return [...starts, ...contains].slice(0, maxSuggestions);
}

// A popup under (or above) the edited cell, put in the page body so the grid does not clip it.
function usePopupPosition(anchorRef, open) {
  const [position, setPosition] = useState(null);
  useLayoutEffect(() => {
    if (!open) return;
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    setPosition(below > 220 || below > rect.top
      ? { left: rect.left, top: rect.bottom + 2, minWidth: rect.width }
      : { left: rect.left, bottom: window.innerHeight - rect.top + 2, minWidth: rect.width });
  }, [anchorRef, open]);
  return position;
}

function CellChoiceEditor({ editing, setValue, finish, cancel, choices }) {
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [active, setActive] = useState(-1);
  const items = useMemo(() => suggestions(choices, editing.value), [choices, editing.value]);
  const position = usePopupPosition(inputRef, true);

  useLayoutEffect(() => {
    const input = inputRef.current;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);
  useLayoutEffect(() => setActive(-1), [editing.value]);
  useLayoutEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onKeyDown(event) {
    if (items.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      event.stopPropagation();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => Math.max(-1, Math.min(items.length - 1, current + step)));
      return;
    }
    if (active >= 0 && (event.key === "Enter" || event.key === "Tab")) {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === "Tab" ? { row: 0, column: event.shiftKey ? -1 : 1 } : { row: 1, column: 0 }, items[active]);
      return;
    }
    cellEditorKeys(event, editing, finish, cancel);
  }

  return (
    <>
      <input
        ref={inputRef}
        className="dataset-sheet-editor"
        spellCheck={false}
        value={editing.value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => finish(null)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={items.length > 0}
        aria-autocomplete="list"
      />
      {position && items.length > 0 && createPortal(
        <ul ref={listRef} className="dataset-sheet-popup dataset-sheet-choices" style={position} role="listbox">
          {items.map((item, index) => (
            <li
              key={item}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : undefined}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => finish(null, item)}
            >
              {item}
            </li>
          ))}
        </ul>,
        document.body
      )}
    </>
  );
}

function CellColorEditor({ outline, editing, setValue, finish, cancel }) {
  const inputRef = useRef(null);
  const pickingRef = useRef(editing.mode === "edit");
  const [open, setOpen] = useState(editing.mode === "edit");

  useLayoutEffect(() => {
    const input = inputRef.current;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);

  function onOpenChange(next) {
    pickingRef.current = next;
    setOpen(next);
    if (!next) inputRef.current?.focus({ preventScroll: true });
  }

  return (
    <span className="dataset-sheet-editor dataset-sheet-color-editor">
      <ColorPicker
        size="small"
        outline={outline}
        open={open}
        onOpenChange={onOpenChange}
        value={isSheetColor(editing.value) ? editing.value : undefined}
        onChangeComplete={(color) => {
          setValue(color.toHexString());
          // Keep the keys (Enter, Tab, Esc) working after a click in the picker.
          window.requestAnimationFrame(() => {
            if (!document.activeElement || document.activeElement === document.body) inputRef.current?.focus({ preventScroll: true });
          });
        }}
        disabledAlpha={false}
        styles={{ popup: { root: { zIndex: 1400 } } }}
      />
      <input
        ref={inputRef}
        spellCheck={false}
        value={editing.value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (!pickingRef.current) finish(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            event.preventDefault();
            onOpenChange(false);
            return;
          }
          cellEditorKeys(event, editing, finish, cancel);
        }}
      />
    </span>
  );
}

// The issues of every cell, kept per row object so only changed rows are checked again.
function useSheetIssues(sheet) {
  const cacheRef = useRef({ key: "", rows: new WeakMap() });
  return useMemo(() => {
    const key = `${sheet.root}\u0000${sheet.columns.join("\u0000")}`;
    if (cacheRef.current.key !== key) cacheRef.current = { key, rows: new WeakMap() };
    const cache = cacheRef.current.rows;
    const idAt = idColumnIndex(sheet);
    const issues = [];
    let errors = 0;
    let warnings = 0;
    sheet.rows.forEach((row, rowIndex) => {
      let rowIssues = cache.get(row);
      if (!rowIssues) {
        rowIssues = [];
        if (!rowIsEmpty(row)) {
          const id = row.cells[idAt] ?? "";
          sheet.columns.forEach((name, column) => {
            const issue = sheetCellIssue(sheet.root, name, row.cells[column] ?? "", id);
            if (issue) rowIssues.push({ column, ...issue });
          });
        }
        cache.set(row, rowIssues);
      }
      for (const issue of rowIssues) {
        issues.push({ row: rowIndex, ...issue });
        if (issue.level === "error") errors += 1;
        else warnings += 1;
      }
    });
    return { issues, errors, warnings };
  }, [sheet]);
}

/**
 * What the grid needs to show and edit the cells of `sheet`, and the sheet's issues.
 * @param {any} sheet
 * @param {{ tipNames?: string[] }} [options]
 */
export function useCellKinds(sheet, { tipNames } = {}) {
  const { language } = useLanguage();
  const { root, columns } = sheet;
  const kinds = useMemo(() => columns.map((name) => sheetColumn(root, name)), [root, columns]);
  const { issues, errors, warnings } = useSheetIssues(sheet);
  const issueAt = useMemo(() => {
    const map = new Map();
    for (const issue of issues) map.set(`${issue.row}:${issue.column}`, issue);
    return map;
  }, [issues]);

  const renderCell = useCallback((value, column, row) => {
    const kind = kinds[column];
    const classes = [];
    if (!kind && column > 0) classes.push("dataset-sheet-cell--unknown");
    if (kind?.kind === "number") classes.push("dataset-sheet-cell--number");
    const issue = issueAt.get(`${row}:${column}`);
    if (issue) classes.push(`dataset-sheet-cell--${issue.level}`);
    const swatch = kind?.kind === "color" && value && isSheetColor(value);
    return {
      className: classes.join(" "),
      title: issue?.message,
      content: swatch ? (
        <>
          {kind.outline
            ? <span className="dataset-sheet-swatch dataset-sheet-swatch--outline" style={{ borderColor: value }} aria-hidden="true" />
            : <span className="dataset-sheet-swatch" style={{ background: value }} aria-hidden="true" />}
          <span className="dataset-sheet-text">{value}</span>
        </>
      ) : null
    };
  }, [issueAt, kinds]);

  const editorFor = useCallback((props) => {
    const kind = kinds[props.editing.column];
    if (kind?.kind === "color") return <CellColorEditor {...props} outline={kind.outline} />;
    const choices = choicesFor(kind, tipNames);
    if (choices?.length) return <CellChoiceEditor {...props} choices={choices} />;
    return null;
  }, [kinds, tipNames]);

  const guide = datasetGuideText(language);
  const columnTitle = useCallback((name) => {
    const entries = guide.types[root]?.columns || [];
    const entry = entries.find(([key]) => key.toLowerCase() === name.toLowerCase())
      || (kinds[columns.indexOf(name)]?.data ? entries.find(([key]) => !/^[a-z_]+$/.test(key)) : null);
    return entry ? `${name}: ${entry[1]}` : name;
  }, [columns, guide, kinds, root]);

  return { renderCell, editorFor, columnTitle, issues, errors, warnings };
}
