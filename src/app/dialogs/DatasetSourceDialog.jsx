import { lazy, Suspense, useEffect, useState } from "react";
import { Button, Modal, Switch } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { datasetWithEditedText } from "../../datasets/editing.js";
import { useAppContext } from "../AppContext.js";

const DatasetTomlCodeEditor = lazy(() => import("./DatasetTomlCodeEditor.jsx"));
const DatasetDataPreview = lazy(() => import("./DatasetDataPreview.jsx"));

// Edit a dataset's TOML by hand; "Preview data" shows its data table.
export function DatasetSourceDialog() {
  const { applyDatasetEditor, datasetEditor, setDatasetEditor, datasets, tree, setDatasetPreview } = useAppContext();
  const { t } = useLanguage();
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const current = datasets.find((item) => item.id === datasetEditor?.id);
  useEffect(() => {
    if (!current || !datasetEditor) return;
    const timer = window.setTimeout(() => {
      try {
        setDatasetPreview(datasetWithEditedText(current, datasetEditor.text, tree).dataset);
      } catch {
        // Keep the last valid preview while TOML is incomplete.
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [current, datasetEditor, tree, setDatasetPreview]);
  const editorId = datasetEditor?.id;
  useEffect(() => {
    if (!editorId) return;
    return () => setDatasetPreview(null);
  }, [editorId, setDatasetPreview]);
  const updateText = (text) => setDatasetEditor((value) => value ? { ...value, text, error: "" } : value);
  return (
    <>
      <Modal
        className="dataset-editor-modal"
        styles={{ mask: { backgroundColor: "transparent", backdropFilter: "none" } }}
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
        styles={{ mask: { backgroundColor: "transparent", backdropFilter: "none" } }}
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
