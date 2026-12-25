import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Checkbox, Dropdown, Input, InputNumber, Modal, Popover, Radio, Select, Tooltip } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { sheetColumn, sheetSchema } from "../../datasets/columnSchema.js";
import { ColorByValueIcon, ColumnAppendIcon } from "./sheetIcons.jsx";
import {
  addColumn, clearRange, colorByValue, colorGroup, deleteColumns, deleteRows, fillDown,
  idColumnIndex, insertRows, renameColumn
} from "../../datasets/sheetEdits.js";
import { categoryPalettes } from "../../utils/color.js";

// The table editor's column tools, "Color by value" and the right-click menu.

// Columns of a style type that the table does not have yet, in the order of the column list.
function missingColumns(sheet) {
  const schema = sheetSchema(sheet.root);
  if (!schema || schema.matrix) return [];
  const present = new Set(sheet.columns.map((name) => name.toLowerCase()));
  return schema.columns.filter((column) => !present.has(column.key.toLowerCase())).map((column) => column.key);
}

export function colorColumns(sheet) {
  return sheet.columns.map((name, index) => ({ name, index })).filter(({ name }) => sheetColumn(sheet.root, name)?.kind === "color");
}

// The column whose values usually group rows for coloring: a label, else the first text column.
function defaultGroupColumn(sheet) {
  const label = sheet.columns.findIndex((name) => /label/i.test(name) && sheetColumn(sheet.root, name)?.kind === "text");
  if (label >= 0) return label;
  const id = idColumnIndex(sheet);
  const other = sheet.columns.findIndex((name, index) => index !== id && ["text", "enum"].includes(sheetColumn(sheet.root, name)?.kind));
  return other >= 0 ? other : id;
}

// A column can go unless it is the id column or one every row needs.
function canDeleteColumn(sheet, index) {
  if (index === idColumnIndex(sheet)) return false;
  const column = sheetColumn(sheet.root, sheet.columns[index]);
  return !column?.required;
}

export function AddColumnButton({ api }) {
  const { t } = useLanguage();
  const { sheet } = api;
  const matrix = sheetSchema(sheet.root)?.matrix;
  const missing = missingColumns(sheet);
  const add = (name) => {
    const next = addColumn(sheet, name);
    api.commit(next);
    const column = next.columns.length - 1;
    api.setSelection({ anchor: { row: 0, column }, focus: { row: 0, column }, reveal: true });
    api.focusGrid();
  };
  const button = (
    <Button type="text" size="small" className="dataset-sheet-tool" icon={<ColumnAppendIcon />} onClick={matrix ? () => add() : undefined} disabled={!matrix && !missing.length}>
      {t("Add column")}
    </Button>
  );
  if (matrix) return <Tooltip title={t("Add a data column")} mouseEnterDelay={0.5}>{button}</Tooltip>;
  return (
    <Dropdown trigger={["click"]} disabled={!missing.length} menu={{ items: missing.map((key) => ({ key, label: key })), onClick: ({ key }) => add(key) }}>
      {button}
    </Dropdown>
  );
}

export function ColorByValueButton({ api, onOpen }) {
  const { t } = useLanguage();
  if (!colorColumns(api.sheet).length) return null;
  return (
    <Tooltip title={t("Give every distinct value of a column its own color")} mouseEnterDelay={0.5}>
      <Button type="text" size="small" className="dataset-sheet-tool" icon={<ColorByValueIcon />} onClick={onOpen}>{t("Color by value")}</Button>
    </Tooltip>
  );
}

// Asks for a row number and selects that row's cell in the active column. Opened from the status
// line or with Ctrl+G in the table.
export function GoToRowButton({ api, open, onOpenChange }) {
  const { t } = useLanguage();
  const inputRef = useRef(null);
  const count = api.sheet.rows.length;
  const [value, setValue] = useState(null);

  function close() {
    onOpenChange(false);
    api.focusGrid();
  }

  function go() {
    if (!Number.isFinite(value)) return;
    // A number past either end goes to the first or last row.
    const cell = { row: Math.min(Math.max(1, Math.round(value)), count) - 1, column: api.selection.focus.column };
    api.setSelection({ anchor: cell, focus: cell, reveal: true });
    close();
  }

  function onKeyDown(event) {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    // Neither key may reach the dataset's window, which Escape would close.
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Enter") go();
    else close();
  }

  return (
    <Popover
      trigger="click"
      placement="topLeft"
      open={open}
      onOpenChange={onOpenChange}
      afterOpenChange={(shown) => {
        if (!shown) return;
        setValue(null);
        inputRef.current?.focus();
      }}
      destroyOnHidden
      content={(
        <div className="dataset-sheet-go-to" onKeyDown={onKeyDown}>
          <InputNumber ref={inputRef} size="small" controls={false} precision={0} value={value} placeholder={`1–${count}`} aria-label={t("Go to row")} onChange={setValue} />
          <Button size="small" type="primary" disabled={!Number.isFinite(value)} onClick={go}>{t("Go")}</Button>
        </div>
      )}
    >
      <button type="button" title="Ctrl+G" disabled={!count}>{t("Go to row")}</button>
    </Popover>
  );
}

export function ColorByValueDialog({ open, api, onClose }) {
  const { t } = useLanguage();
  const { sheet } = api;
  const colors = colorColumns(sheet);
  const [groupColumn, setGroupColumn] = useState(0);
  const [colorColumn, setColorColumn] = useState(0);
  const [palette, setPalette] = useState("preset");
  const [replace, setReplace] = useState(false);

  useEffect(() => {
    if (!open) return;
    setGroupColumn(defaultGroupColumn(sheet));
    const inSelection = colors.find(({ index }) => index >= api.range.left && index <= api.range.right);
    setColorColumn((inSelection || colors[0])?.index ?? 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- set when the dialog opens
  }, [open]);

  function apply() {
    const result = colorByValue(sheet, { groupColumn, colorColumn, palette: categoryPalettes[palette], replace });
    if (result.count) api.commit(result.sheet);
    api.showNotice(t("Colored {count} cells in {groups} groups", { count: result.count, groups: result.groups }));
    onClose();
  }

  const columnOptions = sheet.columns.map((name, index) => ({ value: index, label: name })).filter(({ value }) => !colors.some((color) => color.index === value));
  return (
    <Modal
      title={t("Color by value")}
      open={open}
      okText={t("Apply")}
      cancelText={t("Cancel")}
      onOk={apply}
      onCancel={onClose}
      width={420}
      destroyOnHidden
      afterClose={api.focusGrid}
    >
      <div className="dataset-sheet-form">
        <label className="dataset-sheet-field">
          <span>{t("Rows with the same value in")}</span>
          <Select size="small" value={groupColumn} options={columnOptions} onChange={setGroupColumn} />
        </label>
        <label className="dataset-sheet-field">
          <span>{t("get the same color in")}</span>
          <Select size="small" value={colorColumn} options={colors.map(({ name, index }) => ({ value: index, label: name }))} onChange={setColorColumn} />
        </label>
        <div className="dataset-sheet-field">
          <span>{t("Colors")}</span>
          <Radio.Group size="small" value={palette} onChange={(event) => setPalette(event.target.value)}>
            <Radio value="preset">{t("Preset Palette")}</Radio>
            <Radio value="colorBlind">{t("Color-blind safe")}</Radio>
          </Radio.Group>
          <span className="dataset-sheet-palette" aria-hidden="true">
            {categoryPalettes[palette].map((color) => <span key={color} style={{ background: color }} />)}
          </span>
        </div>
        <Checkbox checked={replace} onChange={(event) => setReplace(event.target.checked)}>
          {t("Replace colors already in the table")}
        </Checkbox>
      </div>
    </Modal>
  );
}

export function RenameColumnDialog({ column, api, onClose }) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  useEffect(() => {
    if (column !== null) setName(api.sheet.columns[column] ?? "");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- set when the dialog opens
  }, [column]);
  const taken = column !== null && api.sheet.columns.some((other, index) => index !== column && other.toLowerCase() === name.trim().toLowerCase());
  const apply = () => {
    if (!name.trim() || taken) return;
    api.commit(renameColumn(api.sheet, column, name));
    onClose();
  };
  return (
    <Modal
      title={t("Rename column")}
      open={column !== null}
      okText={t("Rename")}
      cancelText={t("Cancel")}
      okButtonProps={{ disabled: !name.trim() || taken }}
      onOk={apply}
      onCancel={onClose}
      width={360}
      destroyOnHidden
      afterClose={api.focusGrid}
    >
      <Input autoFocus value={name} onChange={(event) => setName(event.target.value)} onPressEnter={apply} status={taken ? "error" : undefined} />
      {taken && <div className="dataset-sheet-form-error">{t("Another column already has this name")}</div>}
    </Modal>
  );
}

/**
 * The right-click menu of the table: where it opens and what it offers.
 * @param {any} api the editor's api (sheet, commit, range, …)
 * @param {{ onColorByValue: () => void, onRename: (column: number) => void }} actions
 */
export function useSheetContextMenu(api, { onColorByValue, onRename }) {
  const { t } = useLanguage();
  const [menu, setMenu] = useState(null);

  const onContextMenu = (event, cell) => setMenu({ x: event.clientX, y: event.clientY, cell });

  const items = useMemo(() => {
    if (!menu) return [];
    const { sheet, range } = api;
    const matrix = sheetSchema(sheet.root)?.matrix;
    const rows = range.bottom - range.top + 1;
    const header = menu.cell.row < 0;
    const columnName = sheet.columns[menu.cell.column];
    const deletable = [];
    for (let index = range.left; index <= range.right; index += 1) if (canDeleteColumn(sheet, index)) deletable.push(index);
    const colorAt = menu.cell.column >= 0 && sheetColumn(sheet.root, columnName)?.kind === "color";
    const groupAt = defaultGroupColumn(sheet);
    const list = [];
    if (!header) {
      list.push(
        { key: "insert-above", label: rows > 1 ? t("Insert {count} rows above", { count: rows }) : t("Insert row above") },
        { key: "insert-below", label: rows > 1 ? t("Insert {count} rows below", { count: rows }) : t("Insert row below") },
        { key: "delete-rows", label: rows > 1 ? t("Delete {count} rows", { count: rows }) : t("Delete row"), danger: true, disabled: range.top >= sheet.rows.length },
        { type: "divider" },
        { key: "clear", label: t("Clear cells") },
        { key: "fill-down", label: t("Fill down"), extra: "Ctrl+D" }
      );
      if (colorAt && groupAt >= 0 && groupAt !== menu.cell.column && menu.cell.row < sheet.rows.length) {
        const group = String(sheet.rows[menu.cell.row]?.cells[groupAt] ?? "").trim();
        if (group) list.push({ key: "color-group", label: t("Use this color for every row with {column} {value}", { column: sheet.columns[groupAt], value: group }) });
      }
      list.push({ type: "divider" });
    }
    if (matrix) list.push({ key: "add-column", label: t("Add column") });
    if (header && menu.cell.column !== idColumnIndex(sheet) && (matrix || !sheetColumn(sheet.root, columnName))) {
      list.push({ key: "rename-column", label: t("Rename column") });
    }
    if (deletable.length) {
      list.push({ key: "delete-columns", label: deletable.length > 1 ? t("Delete {count} columns", { count: deletable.length }) : t("Delete column"), danger: true });
    }
    if (colorColumns(sheet).length) list.push({ key: "color-by-value", label: t("Color by value…") });
    return list.filter((item, index, all) => item.type !== "divider" || (index > 0 && index < all.length - 1 && all[index - 1].type !== "divider"));
  }, [api, menu, t]);

  function onClick({ key }) {
    const { sheet, range, commit } = api;
    const rows = range.bottom - range.top + 1;
    setMenu(null);
    if (key === "insert-above") commit(insertRows(sheet, range.top, rows));
    else if (key === "insert-below") commit(insertRows(sheet, range.bottom + 1, rows));
    else if (key === "delete-rows") commit(deleteRows(sheet, range.top, range.bottom));
    else if (key === "clear") commit(clearRange(sheet, range));
    else if (key === "fill-down") commit(fillDown(sheet, range));
    else if (key === "color-group") {
      const groupAt = defaultGroupColumn(sheet);
      const color = sheet.rows[menu.cell.row]?.cells[menu.cell.column] ?? "";
      commit(colorGroup(sheet, menu.cell.row, groupAt, menu.cell.column, color));
    } else if (key === "add-column") commit(addColumn(sheet));
    else if (key === "rename-column") onRename(menu.cell.column);
    else if (key === "delete-columns") {
      let next = sheet;
      for (let index = range.right; index >= range.left; index -= 1) if (canDeleteColumn(next, index)) next = deleteColumns(next, index, index);
      commit(next);
    } else if (key === "color-by-value") onColorByValue();
    if (key !== "rename-column" && key !== "color-by-value") api.focusGrid();
  }

  // The anchor goes in the page body: inside the window (which is moved with a transform) a fixed
  // position would be counted from the window, not the page.
  const node = menu && createPortal(
    <Dropdown
      open
      menu={{ items, onClick }}
      onOpenChange={(open) => {
        if (!open) setMenu(null);
      }}
      trigger={["contextMenu"]}
    >
      <span className="dataset-sheet-menu-anchor" style={{ left: menu.x, top: menu.y }} />
    </Dropdown>,
    document.body
  );
  return { onContextMenu, menuNode: node };
}
