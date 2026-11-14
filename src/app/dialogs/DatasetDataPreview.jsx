import { memo, useCallback, useMemo, useRef, useState } from "react";
import { Alert, Button, Input } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { dataBody, parseDatasetForm, pickerColor, previewColor, withDatasetData } from "../../datasets/formModel.js";

// The data of a dataset as an editable table (colour values with a swatch; click it to pick a
// colour). Every change is written back into the dataset's text with onChange; the rest of the
// text is left as it is.

const rowPageSize = 200;

function Swatch({ color, value, onPick }) {
  const picker = pickerColor(value);
  return (
    <span className="dsp-swatch">
      <span className="dsp-swatch-fill" style={{ background: color }} />
      {picker && <input type="color" value={picker} onChange={(event) => onPick(event.target.value)} aria-label={value} />}
    </span>
  );
}

function DeleteButton({ label, onClick }) {
  return <button type="button" className="dsp-icon-button" aria-label={label} title={label} onClick={onClick}>×</button>;
}

const DataRow = memo(function DataRow({ line, index, number, hints, onCell, onDelete, deleteLabel }) {
  if (line.comment !== undefined) {
    return (
      <tr className="dsp-comment-row">
        <td className="dsp-rownum">{number}</td>
        <td colSpan={Math.max(hints.length, 1)}><input value={line.comment} spellCheck={false} onChange={(event) => onCell(index, null, event.target.value)} /></td>
        <td className="dsp-rowtools"><DeleteButton label={deleteLabel} onClick={() => onDelete(index)} /></td>
      </tr>
    );
  }
  return (
    <tr>
      <td className="dsp-rownum">{number}</td>
      {hints.map((hint, column) => {
        const value = line.cells[column] ?? "";
        const color = previewColor(value, hint);
        return (
          <td key={column}>
            <div className="dsp-cell">
              {color && <Swatch color={color} value={value} onPick={(next) => onCell(index, column, next)} />}
              <input value={value} spellCheck={false} onChange={(event) => onCell(index, column, event.target.value)} />
            </div>
          </td>
        );
      })}
      <td className="dsp-rowtools"><DeleteButton label={deleteLabel} onClick={() => onDelete(index)} /></td>
    </tr>
  );
});

function DataTable({ form, commit, formRef }) {
  const { t } = useLanguage();
  const [shown, setShown] = useState(rowPageSize);
  const headerAt = form.lines.findIndex((line) => line.cells);
  const header = useMemo(() => form.lines[headerAt]?.cells || [], [form.lines, headerAt]);
  const columns = Math.max(header.length, ...form.lines.map((line) => line.cells?.length || 0));
  const hints = useMemo(() => Array.from({ length: columns }, (_, column) => header[column] || ""), [header, columns]);

  const onCell = useCallback((index, column, value) => {
    const current = formRef.current;
    commit({
      ...current,
      lines: current.lines.map((line, at) => {
        if (at !== index) return line;
        if (column === null) return { comment: value };
        const cells = [...line.cells];
        while (cells.length <= column) cells.push("");
        cells[column] = value;
        return { cells };
      })
    });
  }, [commit, formRef]);
  const onDelete = useCallback((index) => {
    const current = formRef.current;
    commit({ ...current, lines: current.lines.filter((_, at) => at !== index) });
  }, [commit, formRef]);

  function setHeader(column, value) {
    commit({
      ...form,
      lines: form.lines.map((line, at) => {
        if (at !== headerAt) return line;
        const cells = [...line.cells];
        while (cells.length <= column) cells.push("");
        cells[column] = value;
        return { cells };
      })
    });
  }
  function addRow() {
    commit({ ...form, lines: [...form.lines, { cells: Array(columns).fill("") }] });
    setShown((count) => Math.max(count, form.lines.length + 1));
  }
  function addColumn() {
    commit({
      ...form,
      lines: form.lines.map((line, at) => {
        if (!line.cells) return line;
        const cells = [...line.cells];
        while (cells.length < columns) cells.push("");
        return { cells: [...cells, at === headerAt ? `column_${columns}` : ""] };
      })
    });
  }
  function deleteColumn(column) {
    commit({ ...form, lines: form.lines.map((line) => line.cells ? { cells: line.cells.filter((_, at) => at !== column) } : line) });
  }

  const rows = form.lines.map((line, index) => ({ line, index })).filter(({ index }) => index !== headerAt);
  const dataRows = rows.filter(({ line }) => line.cells).length;
  const deleteLabel = t("Delete row");
  return (
    <div className="dsp">
      <div className="dsp-count">{t("{rows} rows × {columns} columns", { rows: dataRows, columns })}</div>
      <div className="dsp-wrap">
        <table className="dsp-table">
          <thead>
            <tr>
              <th className="dsp-rownum">#</th>
              {hints.map((name, column) => (
                <th key={column}>
                  <div className="dsp-cell">
                    <input value={name} spellCheck={false} onChange={(event) => setHeader(column, event.target.value)} />
                    {column > 0 && <DeleteButton label={t("Delete column")} onClick={() => deleteColumn(column)} />}
                  </div>
                </th>
              ))}
              <th className="dsp-rowtools">
                <button type="button" className="dsp-icon-button dsp-icon-button--add" aria-label={t("Add column")} title={t("Add column")} onClick={addColumn}>+</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map(({ line, index }) => (
              <DataRow key={index} line={line} index={index} number={index + (index < headerAt ? 1 : 0)} hints={hints} onCell={onCell} onDelete={onDelete} deleteLabel={deleteLabel} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="dsp-foot">
        <Button size="small" onClick={addRow}>{t("Add row")}</Button>
        {rows.length > shown && (
          <Button size="small" type="link" onClick={() => setShown((count) => count + rowPageSize)}>
            {t("Show {count} more rows", { count: Math.min(rowPageSize, rows.length - shown) })}
          </Button>
        )}
      </div>
    </div>
  );
}

export default function DatasetDataPreview({ text, onChange }) {
  const { t } = useLanguage();
  const [initial] = useState(() => {
    try {
      return { form: parseDatasetForm(text) };
    } catch (error) {
      return { error: error.message };
    }
  });
  const [form, setForm] = useState(initial.form || null);
  const [error, setError] = useState("");
  const formRef = useRef(form);
  const textRef = useRef(text);
  textRef.current = text;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commit = useCallback((next) => {
    try {
      const nextText = withDatasetData(textRef.current, dataBody(next));
      formRef.current = next;
      setForm(next);
      setError("");
      onChangeRef.current(nextText);
    } catch (problem) {
      setError(problem.message);
    }
  }, []);

  if (!form) return <Alert type="warning" showIcon message={t("The data cannot be previewed")} description={initial.error} />;
  return (
    <>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 8 }} />}
      {form.isText ? (
        <Input.TextArea
          className="dsp-textdata"
          value={form.data}
          spellCheck={false}
          onChange={(event) => commit({ ...form, data: event.target.value })}
        />
      ) : (
        <DataTable form={form} commit={commit} formRef={formRef} />
      )}
    </>
  );
}
