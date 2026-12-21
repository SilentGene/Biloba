import { lazy, Suspense, useRef, useState } from "react";
import { Alert, Button, Modal, Switch } from "antd";
import { sheetFromText, sheetToText } from "../../datasets/sheetModel.js";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";

const DatasetTomlCodeEditor = lazy(() => import("./DatasetTomlCodeEditor.jsx"));
const DatasetSheetEditor = lazy(() => import("../../ui/datasetSheet/DatasetSheetEditor.jsx"));

// The TOML as a table, for "Edit in table": the table's edits are written straight into the text.
function tableOf(text) {
  try {
    return { text, sheet: sheetFromText(text), key: crypto.randomUUID() };
  } catch (error) {
    return { error: error.message, key: crypto.randomUUID() };
  }
}

// Edit a dataset's TOML by hand; "Edit in table" shows its data as a table.
export function DatasetSourceDialog() {
  const { applyDatasetEditor, datasetEditor, setDatasetEditor } = useAppContext();
  const { t } = useLanguage();
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [table, setTable] = useState(null);
  const tableTextRef = useRef("");
  const updateText = (text) => setDatasetEditor((value) => value ? { ...value, text, error: "" } : value);
  const openTable = () => {
    const next = tableOf(datasetEditor?.text || "");
    tableTextRef.current = next.text || "";
    setTable(next);
  };
  return (
    <>
      <Modal
        className="dataset-editor-modal"
        title={datasetEditor ? t("Edit Dataset: {type}", { type: datasetEditor.type }) : t("Edit Dataset")}
        open={Boolean(datasetEditor)}
        width={860}
        okText={t("Apply changes")}
        cancelText={t("Cancel")}
        onOk={applyDatasetEditor}
        onCancel={() => setDatasetEditor(null)}
        modalRender={(modal) => <DraggableModalFrame resetKey={datasetEditor?.id}>{modal}</DraggableModalFrame>}
        destroyOnHidden
      >
        <div className="dataset-editor-content">
          <div className="dataset-editor-toolbar">
            <label className="dataset-editor-whitespace-toggle">
              <Switch size="small" checked={showWhitespace} onChange={setShowWhitespace} />
              {t("Show whitespace")}
            </label>
            <Button size="small" onClick={openTable}>{t("Edit in table")}</Button>
          </div>
          <Suspense fallback={<div className="dataset-source-editor" />}>
            <DatasetTomlCodeEditor
              showWhitespace={showWhitespace}
              value={datasetEditor?.text || ""}
              onChange={updateText}
            />
          </Suspense>
          {datasetEditor?.error && <div className="dataset-editor-error" role="alert">{datasetEditor.error}</div>}
        </div>
      </Modal>
      <Modal
        className="dataset-editor-modal dataset-sheet-modal"
        wrapClassName="dataset-settings-modal-wrap"
        title={datasetEditor ? t("Edit Dataset: {type}", { type: datasetEditor.type }) : t("Edit Dataset")}
        open={Boolean(datasetEditor) && Boolean(table)}
        mask={false}
        footer={<Button type="primary" onClick={() => setTable(null)}>{t("Close")}</Button>}
        onCancel={() => setTable(null)}
        modalRender={(modal) => <DraggableModalFrame resetKey={table?.key} width={980} height={600} minWidth={520} minHeight={340}>{modal}</DraggableModalFrame>}
        destroyOnHidden
      >
        <div className="dataset-editor-content dataset-sheet-content">
          {table?.error && <Alert type="error" showIcon message={table.error} />}
          {table?.sheet && (
            <Suspense fallback={<div className="dataset-sheet" />}>
              <DatasetSheetEditor
                key={table.key}
                initialSheet={table.sheet}
                onSheetChange={(sheet) => {
                  try {
                    updateText(sheetToText(sheet, tableTextRef.current));
                  } catch {
                    // The table always writes a dataset; text that cannot be written stays as it was.
                  }
                }}
              />
            </Suspense>
          )}
        </div>
      </Modal>
    </>
  );
}
