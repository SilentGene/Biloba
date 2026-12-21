import { lazy, Suspense, useEffect, useState } from "react";
import { Modal, Switch } from "antd";
import { datasetWithEditedText } from "../../datasets/editing.js";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";
import { useTipNames } from "../hooks/useDatasetSheet.js";
import { livePreviewTipLimit, useLivePreview } from "../hooks/useSheetDecorations.jsx";

const DatasetTomlCodeEditor = lazy(() => import("./DatasetTomlCodeEditor.jsx"));

// Edit a dataset's TOML by hand. (Its rows are edited as a table in the dataset's settings window.)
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
  const editorId = datasetEditor?.id;
  useEffect(() => {
    setDraft(null);
    setPreviewOn(tipNames.length <= livePreviewTipLimit);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened dataset
  }, [editorId]);
  const updateText = (text) => setDatasetEditor((value) => value ? { ...value, text, error: "" } : value);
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
        <div className="dataset-editor-toolbar">
          <label className="dataset-editor-whitespace-toggle">
            <Switch size="small" checked={showWhitespace} onChange={setShowWhitespace} />
            {t("Show whitespace")}
          </label>
          <span className="dataset-editor-toolbar-end">
            <label className="dataset-sheet-preview-toggle">
              <Switch size="small" checked={previewOn} onChange={setPreviewOn} />
              {t("Show on tree")}
            </label>
          </span>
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
  );
}
