import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Alert, Button, Modal } from "antd";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { DatasetTypeSymbol } from "../../ui/DatasetTypeSymbols.jsx";
import { sheetsEqual } from "../../datasets/sheetModel.js";
import { useAppContext } from "../AppContext.js";
import { useTipNames } from "../hooks/useDatasetSheet.js";
import { useSheetDecorations } from "../hooks/useSheetDecorations.jsx";

const DatasetSheetEditor = lazy(() => import("../../ui/datasetSheet/DatasetSheetEditor.jsx"));

// The table window of a new dataset ("New dataset"). It does not cover the canvas, so the tree
// stays in view while editing; nothing is added until "Add dataset". (A dataset that is there
// already is edited in its settings window, DatasetSettingsDialog.)
export function DatasetSheetDialog() {
  const { t } = useLanguage();
  const {
    applyDatasetSheet, closeDatasetSheet, fileTabs, sheetDialog, sheetDialogStale, tree
  } = useAppContext();
  const tipNames = useTipNames(tree);
  const [error, setError] = useState("");
  const draftRef = useRef(null);
  const key = sheetDialog?.key;

  useEffect(() => {
    draftRef.current = sheetDialog?.initialSheet || null;
    setError("");
  }, [key, sheetDialog?.initialSheet]);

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
          <DatasetTypeSymbol type={type} />
          <strong>{sheetDialog.name}</strong>
          <small>{t("New dataset")}</small>
        </span>
      ) : null}
      open={Boolean(sheetDialog)}
      mask={false}
      keyboard
      onCancel={cancel}
      footer={sheetDialog ? (
        <div className="dataset-settings-footer">
          <span />
          <span className="dataset-settings-footer-end">
            <Button onClick={cancel}>{t("Cancel")}</Button>
            <Button type="primary" disabled={sheetDialogStale} onClick={apply}>
              {t("Add dataset")}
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
