import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Alert, Button, Modal, Switch } from "antd";
import { sheetFromText, sheetToText } from "../../datasets/sheetModel.js";
import { datasetWithEditedText } from "../../datasets/editing.js";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";
import { useTipNames } from "../hooks/useDatasetSheet.js";
import { livePreviewTipLimit, useLivePreview } from "../hooks/useSheetDecorations.jsx";

const DatasetTomlCodeEditor = lazy(() => import("./DatasetTomlCodeEditor.jsx"));
const DatasetSheetEditor = lazy(() => import("../../ui/datasetSheet/DatasetSheetEditor.jsx"));

// The TOML as a table, for "Edit in table".
function tableOf(text) {
  try {
    return { text, sheet: sheetFromText(text), key: crypto.randomUUID() };
  } catch (error) {
    return { error: error.message, key: crypto.randomUUID() };
  }
}

// Edit a dataset's TOML by hand; "Edit in table" shows its data as a table in the same window,
// whose edits are written straight into the text, and "Edit as text" goes back.
export function DatasetSourceDialog() {
  const { applyDatasetEditor, datasetEditor, datasets, setDatasetEditor, setDatasetPreview, tree } = useAppContext();
  const tipNames = useTipNames(tree);
  const [previewOn, setPreviewOn] = useState(true);
  const [draft, setDraft] = useState(null);
  const editorText = datasetEditor?.text;
  const current = datasetEditor ? datasets.find((item) => item.id === datasetEditor.id) : null;

  // The text drawn on the tree as it is typed (debounced), until the window closes.
  useEffect(() => {
    if (!current || editorText === undefined) {
      setDraft(null);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      try {
        setDraft(datasetWithEditedText(current, editorText, tree).dataset);
      } catch {
        // While the text has an error the last draft that could be read stays shown.
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [current, editorText, tree]);
  useLivePreview({ on: previewOn && Boolean(datasetEditor), draft, setDatasetPreview });
  const { t } = useLanguage();
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [table, setTable] = useState(null);
  const tableTextRef = useRef("");
  const editorId = datasetEditor?.id;
  useEffect(() => {
    setTable(null);
    setDraft(null);
    setPreviewOn(tipNames.length <= livePreviewTipLimit);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened dataset
  }, [editorId]);
  const previewSwitch = (
    <label className="dataset-sheet-preview-toggle">
      <Switch size="small" checked={previewOn} onChange={setPreviewOn} />
      {t("Show on tree")}
    </label>
  );
  const updateText = (text) => setDatasetEditor((value) => value ? { ...value, text, error: "" } : value);
  const openTable = () => {
    const next = tableOf(datasetEditor?.text || "");
    tableTextRef.current = next.text || "";
    setTable(next);
  };
  return (
    <Modal
      className="dataset-editor-modal"
      title={datasetEditor ? t("Edit Dataset: {type}", { type: datasetEditor.type }) : t("Edit Dataset")}
      open={Boolean(datasetEditor)}
      width={860}
      okText={t("Apply changes")}
      cancelText={t("Cancel")}
      onOk={applyDatasetEditor}
      onCancel={() => setDatasetEditor(null)}
      modalRender={(modal) => <DraggableModalFrame resetKey={editorId}>{modal}</DraggableModalFrame>}
      destroyOnHidden
    >
      <div className="dataset-editor-content dataset-sheet-content">
        {!table?.sheet && (
          <div className="dataset-editor-toolbar">
            {table ? <span /> : (
              <label className="dataset-editor-whitespace-toggle">
                <Switch size="small" checked={showWhitespace} onChange={setShowWhitespace} />
                {t("Show whitespace")}
              </label>
            )}
            <span className="dataset-editor-toolbar-end">
              {previewSwitch}
              {table
                ? <Button size="small" onClick={() => setTable(null)}>{t("Edit as text")}</Button>
                : <Button size="small" onClick={openTable}>{t("Edit in table")}</Button>}
            </span>
          </div>
        )}
        {table?.error && <Alert type="error" showIcon message={table.error} />}
        {table?.sheet ? (
          <Suspense fallback={<div className="dataset-sheet" />}>
            <DatasetSheetEditor
              tipNames={tipNames}
              key={table.key}
              initialSheet={table.sheet}
              toolbarEnd={<>{previewSwitch}<Button size="small" onClick={() => setTable(null)}>{t("Edit as text")}</Button></>}
              onSheetChange={(sheet) => {
                try {
                  updateText(sheetToText(sheet, tableTextRef.current));
                } catch {
                  // The table always writes a dataset; text that cannot be written stays as it was.
                }
              }}
            />
          </Suspense>
        ) : !table && (
          <Suspense fallback={<div className="dataset-source-editor" />}>
            <DatasetTomlCodeEditor
              showWhitespace={showWhitespace}
              value={datasetEditor?.text || ""}
              onChange={updateText}
            />
          </Suspense>
        )}
        {datasetEditor?.error && <div className="dataset-editor-error" role="alert">{datasetEditor.error}</div>}
      </div>
    </Modal>
  );
}
