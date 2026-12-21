import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Switch, Tooltip } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { addTipRows } from "../../datasets/sheetEdits.js";
import { TipRowsIcon } from "../../ui/datasetSheet/sheetIcons.jsx";
import { sheetDataBody } from "../../datasets/sheetModel.js";
import { useAppContext } from "../AppContext.js";

// Above this many tips the table does not show its draft on the tree unless asked to.
export const livePreviewTipLimit = 5000;

const matchedMark = <span className="dataset-sheet-mark dataset-sheet-mark--matched" aria-hidden="true" />;
const unmatchedMark = <span className="dataset-sheet-mark dataset-sheet-mark--unmatched" aria-hidden="true" />;

// Waits this long after the last edit before reading the draft again (longer for big tables).
function draftDelay(sheet) {
  return sheet.rows.length > 20000 ? 800 : 250;
}

// Shows the draft on the tree while `on`, debounced; clears it when the window closes or the
// preview is switched off. The last draft that could be read stays shown while the text has an error.
export function useLivePreview({ on, draft, setDatasetPreview }) {
  useEffect(() => {
    if (on && draft) setDatasetPreview(draft);
  }, [draft, on, setDatasetPreview]);
  useEffect(() => {
    if (!on) setDatasetPreview(null);
  }, [on, setDatasetPreview]);
  useEffect(() => () => setDatasetPreview(null), [setDatasetPreview]);
}

/**
 * Each row's mark (matched / not matched / none for an empty row) from a dataset's match summary,
 * when `sheet` holds that dataset's data.
 * @param {any} sheet
 * @param {any} match
 */
export function sheetMatchMarks(sheet, match) {
  const unmatched = new Set((match.unmatchedRows || []).map((row) => row.lineNumber));
  const { rowLines } = sheetDataBody(sheet);
  return rowLines.map((line) => (line ? (unmatched.has(line) ? unmatchedMark : matchedMark) : null));
}

// "Add all leaves": a row for every tip that has none (only for types whose rows name tips).
export function useAddTipsTool(namesTips, tipNames) {
  const { t } = useLanguage();
  return useCallback((api) => namesTips && tipNames.length > 0 && (
    <Tooltip title={t("Add a row for every leaf that has none")} mouseEnterDelay={0.5}>
      <Button
        type="text"
        size="small"
        className="dataset-sheet-tool"
        icon={<TipRowsIcon />}
        onClick={() => {
          const { sheet, count } = addTipRows(api.sheet, tipNames);
          if (count) api.commit(sheet);
          api.showNotice(count ? t("Added {count} rows", { count }) : t("Every leaf has a row"));
          api.focusGrid();
        }}
      >
        {t("Add all leaves")}
      </Button>
    </Tooltip>
  ), [namesTips, t, tipNames]);
}

export function SheetMatchCount({ matched, total }) {
  const { t } = useLanguage();
  if (!total) return null;
  return (
    <span className={`dataset-sheet-match${matched < total ? " is-warning" : ""}`}>
      {t("{matched}/{total} rows match the tree", { matched, total })}
    </span>
  );
}

/**
 * What the "New dataset" table window adds to the editor: which rows match the tree, the match
 * count, "Add all leaves" and the live preview on the tree.
 * @param {any} sheetDialog
 * @param {string[]} tipNames
 */
export function useSheetDecorations(sheetDialog, tipNames) {
  const { t } = useLanguage();
  const { setDatasetPreview, sheetDialogStale, sheetDraftDataset, summarizeDatasetMatches } = useAppContext();
  const [previewOn, setPreviewOn] = useState(true);
  const [state, setState] = useState({ draft: null, error: "", marks: null, matched: 0, total: 0 });
  const timerRef = useRef(0);
  const key = sheetDialog?.key;

  useEffect(() => {
    setPreviewOn(tipNames.length <= livePreviewTipLimit);
    setState({ draft: null, error: "", marks: null, matched: 0, total: 0 });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per window: a later tree change keeps the user's choice
  }, [key]);

  const readDraft = useCallback((sheet) => {
    if (!sheetDialog) return;
    const { dataset, error } = sheetDraftDataset(sheet, sheetDialog);
    if (!dataset) {
      setState((current) => ({ ...current, error: error || "" }));
      return;
    }
    const match = summarizeDatasetMatches(dataset);
    const marks = sheetMatchMarks(sheet, match);
    setState({ draft: dataset, error: "", marks, matched: match.matched, total: match.total });
  }, [sheetDialog, sheetDraftDataset, summarizeDatasetMatches]);

  const onSheetChange = useCallback((sheet) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => readDraft(sheet), draftDelay(sheet));
  }, [readDraft]);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useLivePreview({ on: previewOn && !sheetDialogStale, draft: state.draft, setDatasetPreview });

  const namesTips = sheetDialog && sheetDialog.root !== "timescale";
  const tools = useAddTipsTool(namesTips, tipNames);

  const toolbarEnd = sheetDialog && (
    <>
      {namesTips && <SheetMatchCount matched={state.matched} total={state.total} />}
      <Tooltip
        title={tipNames.length > livePreviewTipLimit ? t("Off at first for trees with more than {count} leaves", { count: livePreviewTipLimit }) : t("Draw the table on the tree as you edit, before applying it")}
        mouseEnterDelay={0.5}
      >
        <label className="dataset-sheet-preview-toggle">
          <Switch size="small" checked={previewOn} disabled={sheetDialogStale} onChange={setPreviewOn} />
          {t("Show on tree")}
        </label>
      </Tooltip>
    </>
  );

  const gridProps = useMemo(() => ({ rowMarks: state.marks }), [state.marks]);
  const status = state.error ? <span className="dataset-sheet-status-error" title={state.error}>{state.error}</span> : null;

  return { onSheetChange, gridProps, tools, toolbarEnd, status };
}
