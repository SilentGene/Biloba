import { lazy, Suspense, useState } from "react";
import { Button, Modal, Switch } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";

const DatasetTomlCodeEditor = lazy(() => import("./DatasetTomlCodeEditor.jsx"));
const DatasetDataPreview = lazy(() => import("./DatasetDataPreview.jsx"));

// Edit a dataset's TOML by hand; "Preview data" shows its data table.
export function DatasetSourceDialog() {
  const { applyDatasetEditor, datasetEditor, setDatasetEditor } = useAppContext();
  const { t } = useLanguage();
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const updateText = (text) => setDatasetEditor((value) => value ? { ...value, text, error: "" } : value);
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
            <Button size="small" onClick={() => setPreviewOpen(true)}>{t("Preview data")}</Button>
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
        className="dataset-editor-modal"
        title={t("Preview data")}
        open={Boolean(datasetEditor) && previewOpen}
        width={860}
        footer={null}
        onCancel={() => setPreviewOpen(false)}
        modalRender={(modal) => <DraggableModalFrame>{modal}</DraggableModalFrame>}
        destroyOnHidden
      >
        <div className="dataset-editor-content">
          <Suspense fallback={null}>
            <DatasetDataPreview text={datasetEditor?.text || ""} onChange={updateText} />
          </Suspense>
        </div>
      </Modal>
    </>
  );
}
