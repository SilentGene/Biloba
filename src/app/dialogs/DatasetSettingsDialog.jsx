import { Button, Modal } from "antd";
import { DeleteOutlined, EditOutlined, TableOutlined } from "@ant-design/icons";
import { useEffect } from "react";
import { useLanguage } from "../../i18n.jsx";
import { DatasetEditorPanel } from "../../ui/inspector/DatasetEditorPanel.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { colorToHex } from "../../utils/color.js";
import { useAppContext } from "../AppContext.js";
import { datasetHasTable } from "../hooks/useDatasetSheet.js";
import { isStyleRulesDataset } from "../../datasets/labelRules.js";

// The settings of one dataset, opened by clicking it in the sidebar or on the canvas; it is also
// deleted here. Changes apply at once; the dialog does not block the canvas, so the tree can be
// watched while editing.
export function DatasetSettingsDialog() {
  const { t } = useLanguage();
  const {
    datasetElementModeById, datasets, deleteDataset, openDatasetEditor, openDatasetSheet, setDatasetElementModeById,
    setSettings, setSettingsDatasetId, settings, settingsDatasetId, updateDatasetConfig
  } = useAppContext();
  const dataset = datasets.find((item) => item.id === settingsDatasetId) || null;

  // A deleted dataset, or another file, closes the dialog.
  useEffect(() => {
    if (settingsDatasetId && !dataset) setSettingsDatasetId(null);
  }, [dataset, setSettingsDatasetId, settingsDatasetId]);

  const update = (patch) => setSettings((value) => ({ ...value, ...patch }));
  const updateColor = (key) => (value) => update({ [key]: colorToHex(value, settings[key]) });
  const close = () => setSettingsDatasetId(null);

  return (
    <Modal
      className="dataset-editor-modal dataset-settings-modal"
      wrapClassName="dataset-settings-modal-wrap"
      title={dataset ? (
        <span className="dataset-settings-title">
          <span className="dataset-settings-title-swatch" style={{ background: dataset.color }} aria-hidden="true" />
          <strong>{dataset.name}</strong>
          <small>{dataset.type}</small>
        </span>
      ) : null}
      open={Boolean(dataset)}
      mask={false}
      onCancel={close}
      footer={(
        <div className="dataset-settings-footer">
          <span className="dataset-settings-footer-start">
            {(datasetHasTable(dataset) || isStyleRulesDataset(dataset)) && (
              <Button icon={<TableOutlined />} onClick={() => {
                if (!dataset) return;
                setSettingsDatasetId(null);
                openDatasetSheet(dataset);
              }}>
                {t("Edit in table")}
              </Button>
            )}
            <Button icon={<EditOutlined />} onClick={() => dataset && openDatasetEditor(dataset)}>
              {t("Edit Dataset TOML manually")}
            </Button>
          </span>
          <span className="dataset-settings-footer-end">
            <Button danger icon={<DeleteOutlined />} onClick={() => dataset && deleteDataset(dataset.id)}>{t("Delete dataset")}</Button>
            <Button type="primary" onClick={close}>{t("Close")}</Button>
          </span>
        </div>
      )}
      modalRender={(modal) => (
        <DraggableModalFrame resetKey={settingsDatasetId} width={420} height={640} minWidth={340} minHeight={300}>
          {modal}
        </DraggableModalFrame>
      )}
      destroyOnHidden
    >
      {dataset && (
        <div className="dataset-settings-body">
          <DatasetEditorPanel
            dataset={dataset}
            onConfigChange={(section, patch) => updateDatasetConfig(dataset.id, section, patch)}
            elementMode={datasetElementModeById[dataset.id] || "all"}
            onElementModeChange={(mode) => setDatasetElementModeById((current) => ({ ...current, [dataset.id]: mode }))}
            viewSettings={{ settings, update, updateColor }}
          />
        </div>
      )}
    </Modal>
  );
}
