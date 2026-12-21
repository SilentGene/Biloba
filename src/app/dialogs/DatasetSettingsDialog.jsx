import { Button, Modal } from "antd";
import { DeleteOutlined, EditOutlined, TableOutlined } from "@ant-design/icons";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../i18n.jsx";
import { DatasetEditorPanel } from "../../ui/inspector/DatasetEditorPanel.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { colorToHex } from "../../utils/color.js";
import { useAppContext } from "../AppContext.js";
import { datasetHasTable } from "../hooks/useDatasetSheet.js";
import { isStyleRulesDataset } from "../../datasets/labelRules.js";
import { DatasetTablePane } from "./DatasetTablePane.jsx";

// The settings of one dataset, opened by clicking it in the sidebar or on the canvas, with its rows
// as a table below them (DatasetTablePane; an alignment has none, and the style rules are edited
// in their own window); it is also deleted here. Changes apply at once; the dialog does not block
// the canvas, so the tree can be watched while editing.
// The window's size: as wide as the Library window when it shows a table.
const tableFrame = { width: 1280, height: 720, minWidth: 640, minHeight: 420 };
// A dataset without a table (MSA): as wide as the others, only as high as its settings need.
const wideFrame = { width: 1280, height: 420, minWidth: 640, minHeight: 300 };
// The style rules, whose rules are edited in their own window: only the name.
const settingsFrame = { width: 420, height: 640, minWidth: 340, minHeight: 300 };

// The settings' share of the window's height, set by dragging the bar above the table: null while
// the settings take their own height (up to about half of the window).
function useSplitter(resetKey) {
  const [height, setHeight] = useState(null);
  const [dragging, setDragging] = useState(false);
  const bodyRef = useRef(null);
  const optionsRef = useRef(null);
  const dragRef = useRef(null);
  useEffect(() => setHeight(null), [resetKey]);

  const limit = (value) => {
    const body = bodyRef.current?.getBoundingClientRect().height || 0;
    return Math.round(Math.max(40, Math.min(value, body - 190)));
  };
  const current = () => optionsRef.current?.getBoundingClientRect().height || 0;

  const handlers = {
    onPointerDown(event) {
      if (event.button !== 0) return;
      dragRef.current = { pointerId: event.pointerId, startY: event.clientY, startHeight: current() };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      event.preventDefault();
    },
    onPointerMove(event) {
      const drag = dragRef.current;
      if (drag?.pointerId !== event.pointerId) return;
      setHeight(limit(drag.startHeight + event.clientY - drag.startY));
    },
    onPointerUp(event) {
      if (dragRef.current?.pointerId !== event.pointerId) return;
      dragRef.current = null;
      setDragging(false);
    },
    onPointerCancel() {
      dragRef.current = null;
      setDragging(false);
    },
    onDoubleClick() {
      setHeight(null);
    },
    onKeyDown(event) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      setHeight(limit(current() + (event.key === "ArrowDown" ? 24 : -24)));
    }
  };
  return { height, dragging, bodyRef, optionsRef, handlers };
}

export function DatasetSettingsDialog() {
  const { t } = useLanguage();
  const {
    datasetElementModeById, datasets, deleteDataset, openDatasetEditor, openStyleRules, setDatasetElementModeById,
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
  const styleRules = isStyleRulesDataset(dataset);
  const withTable = datasetHasTable(dataset) && !styleRules;
  const splitter = useSplitter(settingsDatasetId);

  return (
    <Modal
      className={`dataset-editor-modal dataset-settings-modal${withTable ? " dataset-settings-modal--table" : ""}`}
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
            {styleRules && (
              <Button icon={<TableOutlined />} onClick={() => {
                setSettingsDatasetId(null);
                openStyleRules();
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
        <DraggableModalFrame resetKey={settingsDatasetId} {...(styleRules ? settingsFrame : withTable ? tableFrame : wideFrame)}>
          {modal}
        </DraggableModalFrame>
      )}
      destroyOnHidden
    >
      {dataset && (
        <div className="dataset-settings-body" ref={splitter.bodyRef}>
          <div
            className={`dataset-settings-options${withTable && splitter.height !== null ? " is-sized" : ""}`}
            ref={splitter.optionsRef}
            style={withTable && splitter.height !== null ? { height: splitter.height } : undefined}
          >
            <DatasetEditorPanel
              dataset={dataset}
              onConfigChange={(section, patch) => updateDatasetConfig(dataset.id, section, patch)}
              elementMode={datasetElementModeById[dataset.id] || "all"}
              onElementModeChange={(mode) => setDatasetElementModeById((current) => ({ ...current, [dataset.id]: mode }))}
              viewSettings={{ settings, update, updateColor }}
            />
          </div>
          {withTable && (
            <div
              className={`dataset-settings-splitter${splitter.dragging ? " is-dragging" : ""}`}
              role="separator"
              aria-orientation="horizontal"
              aria-label={t("Drag to resize the settings; double-click to reset")}
              title={t("Drag to resize the settings; double-click to reset")}
              tabIndex={0}
              {...splitter.handlers}
            />
          )}
          {withTable && (
            <div className="dataset-settings-table">
              <DatasetTablePane key={dataset.id} dataset={dataset} />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
