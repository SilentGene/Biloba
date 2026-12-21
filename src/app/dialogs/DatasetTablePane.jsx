import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "antd";
import { datasetEditableText } from "../../datasets/editing.js";
import { sheetFromText, sheetsEqual } from "../../datasets/sheetModel.js";
import { useAppContext } from "../AppContext.js";
import { useTipNames } from "../hooks/useDatasetSheet.js";
import { livePreviewTipLimit, SheetMatchCount, sheetMatchMarks, useAddTipsTool } from "../hooks/useSheetDecorations.jsx";

const DatasetSheetEditor = lazy(() => import("../../ui/datasetSheet/DatasetSheetEditor.jsx"));

// Waits this long after the last edit before writing the table into the dataset (longer for big
// tables and trees, whose redraw takes a while).
function applyDelay(sheet, tipCount) {
  if (sheet.rows.length > 20000 || tipCount > livePreviewTipLimit) return 900;
  return 300;
}

function loadTable(text) {
  try {
    return { key: crypto.randomUUID(), sheet: sheetFromText(text) };
  } catch (error) {
    return { key: crypto.randomUUID(), error: error.message };
  }
}

/**
 * The rows of a dataset as a table, in its settings window. Edits are written into the dataset
 * as they are made (each pause in editing is one undo step of the file), like the settings above
 * the table. When the rows change elsewhere (a setting that rewrites every row, undo, the TOML
 * editor) the table is read again.
 */
export function DatasetTablePane({ dataset }) {
  const { applyDatasetTable, summarizeDatasetMatches, tree } = useAppContext();
  const tipNames = useTipNames(tree);
  const text = datasetEditableText(dataset);
  const [table, setTable] = useState(() => loadTable(text));
  const [error, setError] = useState("");
  const [match, setMatch] = useState(null);
  // The text the table was read from or last wrote, and the sheet of that text.
  const syncedTextRef = useRef(text);
  const syncedSheetRef = useRef(table.sheet || null);
  const sheetRef = useRef(table.sheet || null);
  const timerRef = useRef(0);
  const applyRef = useRef(applyDatasetTable);
  applyRef.current = applyDatasetTable;
  const datasetId = dataset.id;

  function apply() {
    timerRef.current = 0;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const result = applyRef.current(datasetId, sheet);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError("");
    syncedTextRef.current = result.text;
    syncedSheetRef.current = sheet;
  }
  const applyNowRef = useRef(apply);
  applyNowRef.current = apply;

  // The dataset changed: by this table (nothing to do), by a setting that left the rows alone,
  // or with other rows, which are read into the table again.
  useEffect(() => {
    if (text === syncedTextRef.current) return;
    syncedTextRef.current = text;
    const next = loadTable(text);
    if (next.sheet && syncedSheetRef.current && sheetsEqual(next.sheet, syncedSheetRef.current)) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = 0;
    syncedSheetRef.current = next.sheet || null;
    sheetRef.current = next.sheet || null;
    setError("");
    setTable(next);
  }, [text]);

  // Edits not yet written when the window closes are written then.
  useEffect(() => () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      applyNowRef.current();
    }
  }, []);

  // Which rows match the tree, once the table and the dataset agree.
  useEffect(() => {
    if (dataset.type === "TIMESCALE" || !tree) {
      setMatch(null);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const sheet = syncedSheetRef.current;
      if (!sheet || text !== syncedTextRef.current) return;
      const summary = summarizeDatasetMatches(dataset);
      setMatch({ marks: sheetMatchMarks(sheet, summary), matched: summary.matched, total: summary.total });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [dataset, summarizeDatasetMatches, text, tree]);

  const namesTips = dataset.type !== "TIMESCALE";
  const tools = useAddTipsTool(namesTips, tipNames);
  const gridProps = useMemo(() => ({ rowMarks: match?.marks || null }), [match]);

  if (table.error) return <Alert type="error" showIcon message={table.error} />;
  return (
    <Suspense fallback={<div className="dataset-sheet" />}>
      <DatasetSheetEditor
        key={table.key}
        tipNames={tipNames}
        initialSheet={table.sheet}
        onSheetChange={(sheet) => {
          sheetRef.current = sheet;
          window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => applyNowRef.current(), applyDelay(sheet, tipNames.length));
        }}
        gridProps={gridProps}
        tools={tools}
        toolbarEnd={namesTips && match ? <SheetMatchCount matched={match.matched} total={match.total} /> : null}
        status={error ? <span className="dataset-sheet-status-error" title={error}>{error}</span> : null}
      />
    </Suspense>
  );
}
