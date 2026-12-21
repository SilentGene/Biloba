import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Alert, Button, Modal } from "antd";
import { EditOutlined } from "@ant-design/icons";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { DatasetTypeSymbol } from "../../ui/DatasetTypeSymbols.jsx";
import { sheetsEqual } from "../../datasets/sheetModel.js";
import { useAppContext } from "../AppContext.js";
import { useTipNames } from "../hooks/useDatasetSheet.js";
import { useSheetDecorations } from "../hooks/useSheetDecorations.jsx";

const DatasetSheetEditor = lazy(() => import("../../ui/datasetSheet/DatasetSheetEditor.jsx"));

// The table editor window for one dataset (or a new one). It does not cover the canvas, so the
// tree stays in view while editing; nothing changes until "Apply changes".
export function DatasetSheetDialog() {
  const { t } = useLanguage();
  const {
    applyDatasetSheet, closeDatasetSheet, datasets, fileTabs, openSheetInTomlEditor, sheetDialog, sheetDialogStale, tree
  } = useAppContext();
  const tipNames = useTipNames(tree);
  const [error, setError] = useState("");
  const draftRef = useRef(null);
  const key = sheetDialog?.key;

  useEffect(() => {
    draftRef.current = sheetDialog?.initialSheet || null;
    setError("");
  }, [key, sheetDialog?.initialSheet]);

  const dataset = sheetDialog?.mode === "edit" ? datasets.find((item) => item.id === sheetDialog.datasetId) : null;
  const decorations = useSheetDecorations(sheetDialog, tipNames);
  const changed = () => Boolean(sheetDialog && draftRef.current && !sheetsEqual(draftRef.current, sheetDialog.initialSheet));

  function cancel() {
    if (!changed()) {
      closeDatasetSheet();
      return;
    }
    Modal.confirm({
      title: t("Discard the changes in the table?"),
      okText: t("Discard"),
      okButtonProps: { danger: true },
      cancelText: t("Keep editing"),
      onOk: closeDatasetSheet
    });
  }

  function apply() {
    const problem = applyDatasetSheet(draftRef.current);
    setError(problem);
  }

  const fileName = sheetDialogStale ? fileTabs.find((tab) => tab.fileId === sheetDialog?.fileId)?.name : "";
  const type = sheetDialog?.root;

  return (
    <Modal
      className="dataset-editor-modal dataset-sheet-modal"
      wrapClassName="dataset-settings-modal-wrap"
      title={sheetDialog ? (
        <span className="dataset-settings-title">
          {dataset
            ? <span className="dataset-settings-title-swatch" style={{ background: dataset.color }} aria-hidden="true" />
            : <DatasetTypeSymbol type={type} />}
          <strong>{dataset?.name || sheetDialog.name}</strong>
          <small>{sheetDialog.mode === "new" ? t("New dataset") : dataset?.type}</small>
        </span>
      ) : null}
      open={Boolean(sheetDialog)}
      mask={false}
      keyboard
      onCancel={cancel}
      footer={sheetDialog ? (
        <div className="dataset-settings-footer">
          {sheetDialog.mode === "edit" ? (
            <Button icon={<EditOutlined />} disabled={sheetDialogStale} onClick={() => openSheetInTomlEditor(draftRef.current)}>
              {t("Edit Dataset TOML manually")}
            </Button>
          ) : <span />}
          <span className="dataset-settings-footer-end">
            <Button onClick={cancel}>{t("Cancel")}</Button>
            <Button type="primary" disabled={sheetDialogStale} onClick={apply}>
              {sheetDialog.mode === "new" ? t("Add dataset") : t("Apply changes")}
            </Button>
          </span>
        </div>
      ) : null}
      modalRender={(modal) => (
        <DraggableModalFrame resetKey={key} width={980} height={640} minWidth={520} minHeight={340}>
          {modal}
        </DraggableModalFrame>
      )}
      destroyOnHidden
    >
      {sheetDialog && (
        <div className="dataset-editor-content dataset-sheet-content">
          {sheetDialogStale && (
            <Alert type="warning" showIcon className="dataset-sheet-alert" message={t("This table belongs to {file}. Switch back to it to apply the changes.", { file: fileName || "" })} />
          )}
          {error && <Alert type="error" showIcon closable className="dataset-sheet-alert" message={error} onClose={() => setError("")} />}
          <Suspense fallback={<div className="dataset-sheet" />}>
            <DatasetSheetEditor
              tipNames={tipNames}
              key={key}
              initialSheet={sheetDialog.initialSheet}
              onSheetChange={(sheet) => {
                draftRef.current = sheet;
                decorations.onSheetChange(sheet);
              }}
              gridProps={decorations.gridProps}
              tools={decorations.tools}
              toolbarEnd={decorations.toolbarEnd}
              status={decorations.status}
            />
          </Suspense>
        </div>
      )}
    </Modal>
  );
}
