import {
  Button,
  Checkbox,
  Divider,
  Input,
  InputNumber,
  Modal,
  Select,
  Space
} from "antd";
import { ClipboardPaste, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { AppearanceControlRow } from "./controls.jsx";
import { ColorPicker } from "../ColorPicker.jsx";
import { colorToHex } from "../../utils/color.js";
import { LEGEND_LINE_WIDTH, isLegendLine, legendAlignmentOptions, legendShapeOptions, normalizeLegendEntry } from "../../model/legends.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

// The list value of the support values shown as branch label symbols; datasets are listed by id.
const supportOption = "branch-label-support";

// Choose the dataset, or the support values on the branches (`supportLegend`, null when not shown as
// symbols), a new legend is inferred from. `open` starts on `preferredDatasetId`.
export function LegendInferenceDialog({ open, datasets = [], supportLegend = null, preferredDatasetId, onCancel, onConfirm, onConfirmSupport }) {
  const { t } = useLanguage();
  const [datasetId, setDatasetId] = useState(null);
  useEffect(() => {
    if (!open) return;
    setDatasetId(datasets.some((item) => item.id === preferredDatasetId) ? preferredDatasetId : datasets[0]?.id || (supportLegend ? supportOption : null));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- chosen once, when it opens
  const options = datasets.map((item) => ({
    value: item.id,
    label: `${item.name} · ${item.type} · ${t("{count} values", { count: item.items || item.matched || item.rows?.length || 0 })}`
  }));
  if (supportLegend) {
    options.push({
      value: supportOption,
      label: `${t(supportLegend.name)} · ${t("Branch Label")} · ${t("{count} categories", { count: supportLegend.entries.length })}`
    });
  }
  return (
    <Modal
      open={open}
      title={t("Choose a dataset")}
      okText={t("Create legend")}
      cancelText={t("Cancel")}
      okButtonProps={{ disabled: !datasetId }}
      onOk={() => {
        if (datasetId === supportOption) onConfirmSupport();
        else if (datasetId) onConfirm(datasetId);
      }}
      onCancel={onCancel}
      destroyOnHidden
    >
      <div className="legend-dataset-picker">
        <p>{t("Select the dataset whose categories, colors, and symbols should be used.")}</p>
        <Select
          autoFocus
          value={datasetId}
          placeholder={t("Select a dataset")}
          options={options}
          onChange={setDatasetId}
        />
      </div>
    </Modal>
  );
}

// Buttons that align or space out all legend groups on the canvas.
export function LegendAlignPanel({ onAlign }) {
  const { t } = useLanguage();
  return (
    <div className="legend-align-panel">
      <span className="legend-align-label">{t("Align legends")}</span>
      <div className="legend-align-buttons" role="group" aria-label={t("Align all legends")}>
        {legendAlignmentOptions.map((option) => (
          <Button
            key={option.value}
            className="legend-align-button"
            icon={React.createElement(option.icon, { className: "legend-alignment-icon", size: 22, strokeWidth: 1.8 })}
            aria-label={t(option.label)}
            title={t(option.label)}
            onClick={() => onAlign(option.value)}
          />
        ))}
      </div>
    </div>
  );
}

export function LegendGroupEditor({ legend, onUpdate, onDelete }) {
  const { t } = useLanguage();
  const patchLegend = (patch) => onUpdate(legend.id, patch);
  const patchEntry = (entryId, patch) => patchLegend({
    entries: legend.entries.map((entry) => entry.id === entryId ? normalizeLegendEntry({ ...entry, ...patch }) : entry)
  });
  const addEntry = () => patchLegend({
    entries: [...legend.entries, normalizeLegendEntry({}, legend.entries.length)]
  });
  const confirmCategoryStyleSync = (sourceEntry, sourceIndex) => {
    const otherCategoryCount = legend.entries.length - 1;
    if (otherCategoryCount < 1) return;
    Modal.confirm({
      title: t("Sync category style?"),
      content: t("Apply the shape, stroke color, and stroke width from Category {number} to the other categories ({count})? Labels and fill colors will not change.", { number: sourceIndex + 1, count: otherCategoryCount }),
      okText: t("Sync style"),
      cancelText: t("Cancel"),
      centered: true,
      onOk: () => patchLegend({
        entries: legend.entries.map((entry) => entry.id === sourceEntry.id ? entry : normalizeLegendEntry({
          ...entry,
          shape: sourceEntry.shape,
          strokeColor: sourceEntry.strokeColor,
          strokeWidth: sourceEntry.strokeWidth
        }))
      })
    });
  };

  return (
    <div className="legend-editor">
      <div className="legend-editor-heading">
        <strong>{t("Group appearance")}</strong>
        {onDelete && <Button danger type="text" size="small" icon={<Trash2 size={14} />} onClick={() => onDelete(legend.id)}>{t("Remove")}</Button>}
      </div>
      <div className="appearance-form">
        <AppearanceControlRow label={t("Title")}><Input value={legend.title} onChange={(event) => patchLegend({ title: event.target.value })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Show title")}><Checkbox checked={legend.showTitle} onChange={(event) => patchLegend({ showTitle: event.target.checked })}>{t("Show")}</Checkbox></AppearanceControlRow>
        <AppearanceControlRow label={t("Position")}>
          <Space.Compact block>
            <span className="compact-prefix">X</span>
            <InputNumber aria-label={t("Legend x position")} value={Math.round(legend.x)} onChange={(x) => patchLegend({ x: Number(x) || 0 })} />
            <span className="compact-prefix">Y</span>
            <InputNumber aria-label={t("Legend y position")} value={Math.round(legend.y)} onChange={(y) => patchLegend({ y: Number(y) || 0 })} />
          </Space.Compact>
        </AppearanceControlRow>
        <AppearanceControlRow label={t("Group border")}><Checkbox checked={legend.showBorder} onChange={(event) => patchLegend({ showBorder: event.target.checked })}>{t("Show")}</Checkbox></AppearanceControlRow>
        {legend.showBorder && (
          <div className="legend-border-options" role="group" aria-label={t("Group border settings")}>
            <AppearanceControlRow label={t("Border color")}><ColorPicker outline value={legend.borderColor} onChange={(value) => patchLegend({ borderColor: colorToHex(value, legend.borderColor) })} /></AppearanceControlRow>
            <AppearanceControlRow label={t("Border width")}><InputNumber min={0} max={12} step={0.5} value={legend.borderWidth} onChange={(borderWidth) => patchLegend({ borderWidth })} /></AppearanceControlRow>
          </div>
        )}
        <AppearanceControlRow label={t("Divider")}><Checkbox checked={legend.showDivider} onChange={(event) => patchLegend({ showDivider: event.target.checked })}>{t("Show")}</Checkbox></AppearanceControlRow>
        <AppearanceControlRow label={t("Background")}><Checkbox checked={legend.showBackground} onChange={(event) => patchLegend({ showBackground: event.target.checked })}>{t("Show")}</Checkbox></AppearanceControlRow>
        {legend.showBackground && (
          <div className="legend-border-options" role="group" aria-label={t("Background settings")}>
            <AppearanceControlRow label={t("Background color")}><ColorPicker value={legend.backgroundColor} onChange={(value) => patchLegend({ backgroundColor: colorToHex(value, legend.backgroundColor) })} /></AppearanceControlRow>
          </div>
        )}
        <AppearanceControlRow label={t("Title color")}><ColorPicker value={legend.titleColor} onChange={(value) => patchLegend({ titleColor: colorToHex(value, legend.titleColor) })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Title size")}><InputNumber min={8} max={72} value={legend.titleSize} onChange={(titleSize) => patchLegend({ titleSize })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Text color")}><ColorPicker value={legend.textColor} onChange={(value) => patchLegend({ textColor: colorToHex(value, legend.textColor) })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Text size")}><InputNumber min={8} max={72} value={legend.textSize} onChange={(textSize) => patchLegend({ textSize })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Symbol size")}><InputNumber min={4} max={64} value={legend.symbolSize} onChange={(symbolSize) => patchLegend({ symbolSize })} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Category gap")}><InputNumber min={0} max={64} step={1} value={legend.categoryGap} suffix="px" onChange={(categoryGap) => patchLegend({ categoryGap })} /></AppearanceControlRow>
      </div>

      <Divider titlePlacement="start" plain>{t("Categories")}</Divider>
      <div className="legend-entry-list">
        {legend.entries.map((entry, index) => (
          <div className="legend-entry-editor" key={entry.id}>
            <div className="legend-entry-heading">
              <strong>{t("Category {number}", { number: index + 1 })}</strong>
              <span className="legend-entry-actions">
                <Button
                  className="legend-entry-sync-button"
                  type="text"
                  size="small"
                  disabled={legend.entries.length < 2}
                  aria-label={t("Sync category {number} style to other categories", { number: index + 1 })}
                  title={t("Sync shape and stroke style to the other categories")}
                  icon={<ClipboardPaste size={13} />}
                  onClick={() => confirmCategoryStyleSync(entry, index)}
                />
                <Button
                  type="text"
                  danger
                  size="small"
                  aria-label={t("Remove category {number}", { number: index + 1 })}
                  icon={<Trash2 size={13} />}
                  onClick={() => patchLegend({ entries: legend.entries.filter((item) => item.id !== entry.id) })}
                />
              </span>
            </div>
            <Input value={entry.label} aria-label={t("Category {number} label", { number: index + 1 })} onChange={(event) => patchEntry(entry.id, { label: event.target.value })} />
            <div className="legend-entry-style-row">
              <Select value={entry.shape} options={translateOptions(legendShapeOptions, t)} onChange={(shape) => patchEntry(entry.id, isLegendLine(shape) ? { shape, strokeWidth: Math.max(entry.strokeWidth, LEGEND_LINE_WIDTH) } : { shape })} />
              <ColorPicker value={entry.fillColor} onChange={(value) => patchEntry(entry.id, { fillColor: colorToHex(value, entry.fillColor) })} />
              <ColorPicker outline disabled={isLegendLine(entry.shape)} value={entry.strokeColor} onChange={(value) => patchEntry(entry.id, { strokeColor: colorToHex(value, entry.strokeColor) })} />
              <InputNumber min={0} max={12} step={0.5} value={entry.strokeWidth} aria-label={t("Category {number} stroke width", { number: index + 1 })} onChange={(strokeWidth) => patchEntry(entry.id, { strokeWidth })} />
            </div>
          </div>
        ))}
      </div>
      <Button block icon={<Plus size={14} />} onClick={addEntry}>{t("Add category")}</Button>
    </div>
  );
}
