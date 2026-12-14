import {
  Alert,
  Button,
  Checkbox,
  Collapse,
  Radio
} from "antd";
import { EditOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { CompactRow, FieldPair } from "./controls.jsx";
import { parseDatasetBoolean } from "../../datasets/config.js";
import { labelAttachableTypes } from "../../datasets/tracks.js";
import {
  DatasetNameControl,
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetSwatch,
  datasetConfigValue
} from "./datasetControls.jsx";
import { addNodeSections } from "./datasetSections/node.jsx";
import { addBranchSections } from "./datasetSections/branch.jsx";
import { addColoredRangeSections } from "./datasetSections/coloredRange.jsx";
import { addColoredStripSections } from "./datasetSections/coloredStrip.jsx";
import { addHeatmapSections } from "./datasetSections/heatmap.jsx";
import { addBarSections } from "./datasetSections/bar.jsx";
import { addBinarySections } from "./datasetSections/binary.jsx";
import { addGeneSections } from "./datasetSections/geneOrder.jsx";
import { addMsaSections } from "./datasetSections/msa.jsx";
import { addTimescaleSections } from "./datasetSections/timescale.jsx";
import { useLanguage } from "../../i18n.jsx";
export function DatasetEditorListPanel({
  datasets = [],
  selectedDatasetId,
  onSelectDataset,
  onConfigChange,
  datasetElementModeById,
  onDatasetElementModeChange,
  onOpenManualEditor,
  viewSettings
}) {
  const { t } = useLanguage();
  const [openDatasetId, setOpenDatasetId] = useState(null);

  useEffect(() => {
    if (selectedDatasetId && datasets.some((dataset) => dataset.id === selectedDatasetId)) {
      setOpenDatasetId(selectedDatasetId);
    }
  }, [datasets, selectedDatasetId]);

  useEffect(() => {
    if (openDatasetId && !datasets.some((dataset) => dataset.id === openDatasetId)) {
      setOpenDatasetId(null);
    }
  }, [datasets, openDatasetId]);

  if (!datasets.length) {
    return <div className="dataset-editor-placeholder">{t("No dataset has been added.")}</div>;
  }

  return (
    <Collapse
      className="dataset-settings-collapse"
      accordion
      activeKey={openDatasetId ? [openDatasetId] : []}
      onChange={(keys) => {
        const nextDatasetId = (Array.isArray(keys) ? keys[0] : keys) || null;
        setOpenDatasetId(nextDatasetId);
        if (nextDatasetId) onSelectDataset(nextDatasetId);
      }}
      items={datasets.map((dataset, index) => ({
        key: dataset.id,
        label: (
          <span className="dataset-collapse-label" data-dataset-id={dataset.id}>
            <span style={{ "--dataset-color": dataset.color }}>{index + 1}</span>
            <strong>{dataset.name}</strong>
            <small>{dataset.type} · {dataset.items || dataset.matched || 0}</small>
            <button
              type="button"
              className="dataset-manual-edit-button"
              title={t("Edit Dataset TOML manually")}
              aria-label={t("Edit Dataset TOML manually")}
              onClick={(event) => { event.stopPropagation(); onOpenManualEditor(dataset); }}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <EditOutlined />
            </button>
          </span>
        ),
        children: (
          <DatasetEditorPanel
            dataset={dataset}
            onConfigChange={(section, patch) => onConfigChange(dataset.id, section, patch)}
            elementMode={datasetElementModeById[dataset.id] || "all"}
            onElementModeChange={(mode) => onDatasetElementModeChange(dataset.id, mode)}
            viewSettings={viewSettings}
          />
        )
      }))}
    />
  );
}

export function DatasetEditorPanel({ dataset, onConfigChange, elementMode, onElementModeChange, viewSettings }) {
  const { t } = useLanguage();
  const config = (section, key, fallback) => datasetConfigValue(dataset, section, key, fallback);

  const update = (section, key, value) => onConfigChange(section, { [key]: value });

  const commonName = <DatasetNameControl dataset={dataset} onChange={(name) => update("general", "name", name)} />;

  const marginControl = (
    <>
      <DatasetNumberControl label={t("Left margin")} value={config("general", "margin_left", 0)} step={0.25} onChange={(value) => update("general", "margin_left", value)} />
      {labelAttachableTypes.includes(dataset.type) && (
        <Checkbox checked={parseDatasetBoolean(config("general", "attach_to_labels", false), false)} onChange={(event) => update("general", "attach_to_labels", event.target.checked)}>{t("Attach to tip labels")}</Checkbox>
      )}
    </>
  );

  const labelControls = (section = "label") => (
    <div className="appearance-form">
      <Checkbox checked={parseDatasetBoolean(config(section, "show_labels", true), true)} onChange={(event) => update(section, "show_labels", event.target.checked)}>{t("Show labels")}</Checkbox>
      <CompactRow label={t("Text")}>
        <DatasetNumberInput label={t("Font size")} value={config(section, "label_font_size", 10)} min={1} max={200} suffix="px" onChange={(value) => update(section, "label_font_size", value)} />
        <DatasetSwatch label={t("Color")} value={config(section, "label_color", "#000000")} onChange={(value) => update(section, "label_color", value)} />
      </CompactRow>
      <FieldPair items={[
        { label: t("Rotation"), children: <DatasetNumberInput label={t("Rotation")} value={config(section, "label_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update(section, "label_rotation", value)} /> },
        { label: t("Shift"), children: <DatasetNumberInput label={t("Shift")} value={config(section, "label_shift", 0)} step={0.5} suffix="px" onChange={(value) => update(section, "label_shift", value)} /> }
      ]} />
    </div>
  );

  const sections = [];

  if (dataset.type === "LEAF_LABEL") {
    sections.push({ key: "general", label: t("General"), children: <div className="appearance-form">{commonName}</div> });
  }

  addNodeSections({ commonName, config, dataset, sections, t, update });

  addBranchSections({ commonName, config, dataset, sections, t, update });

  addColoredRangeSections({ commonName, config, dataset, sections, t, update });

  addColoredStripSections({ commonName, config, dataset, marginControl, sections, t, update });

  addHeatmapSections({ commonName, config, dataset, marginControl, sections, t, update });

  addBarSections({ commonName, config, dataset, labelControls, marginControl, sections, t, update });

  addBinarySections({ commonName, config, dataset, labelControls, marginControl, sections, t, update });

  addGeneSections({ commonName, dataset, marginControl, sections, t, update });

  addMsaSections({ commonName, config, dataset, marginControl, sections, t, update });

  addTimescaleSections({ commonName, config, dataset, sections, t, update, viewSettings });

  const showsOverrideWarning = ["NODE", "BRANCH", "COLORED_RANGE", "COLORED_STRIP"].includes(dataset.type);

  return (
    <div className="dataset-panel-editor">
      {showsOverrideWarning && (
        <Alert
          type="info"
          showIcon
          title={t("Dataset element settings")}
          description={(
            <Radio.Group className="dataset-element-mode" value={elementMode} onChange={(event) => onElementModeChange(event.target.value)}>
              <Radio value="all">{t("Overwrite all settings")}</Radio>
              <Radio value="defaults">{t("Only update unset settings")}</Radio>
            </Radio.Group>
          )}
        />
      )}
      <div className="dataset-subsections">
        {sections.map((section) => (
          <div className="dataset-subsection" key={section.key}>
            <h4>{section.label}</h4>
            {section.children}
          </div>
        ))}
      </div>
    </div>
  );
}
