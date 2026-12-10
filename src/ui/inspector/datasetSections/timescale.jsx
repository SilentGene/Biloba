import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { DatasetNumberInput, DatasetSwatch } from "../datasetControls.jsx";
import { parseDatasetBoolean } from "../../../datasets/config.js";
import { timescaleDefaults } from "../../../datasets/timescale.js";
import { msg, translateOptions } from "../../../i18n.jsx";
import { TimeGridControls } from "../timeTreeSection.jsx";

const positionOptions = [
  { value: "below", label: msg("Below") },
  { value: "above", label: msg("Above") },
  { value: "behind", label: msg("Behind") }
];

// Settings sections for a timescale dataset (bands drawn with the time axis).
export function addTimescaleSections({ commonName, config, dataset, sections, update, t, viewSettings }) {
  if (dataset.type !== "TIMESCALE") return;
  const labelColor = String(config("label", "label_color", timescaleDefaults.label_color) || "auto");
  const autoColor = labelColor.toLowerCase() === "auto";
  sections.push(
    {
      key: "general", label: t("General"), children: (
        <div className="appearance-form">
          {commonName}
          <p className="inspector-note">{t("Bands are drawn with the time axis: turn it on in the Time Tree section.")}</p>
        </div>
      )
    },
    {
      key: "band", label: t("Bands"), children: (
        <div className="appearance-form">
          <AppearanceControlRow label={t("Position")}>
            <Select value={String(config("band", "position", timescaleDefaults.position)).toLowerCase()} options={translateOptions(positionOptions, t)} onChange={(value) => update("band", "position", value)} />
          </AppearanceControlRow>
          <FieldPair items={[
            { label: t("Row height"), children: <DatasetNumberInput label={t("Row height")} value={config("band", "band_height", timescaleDefaults.band_height)} min={1} max={200} suffix="px" onChange={(value) => update("band", "band_height", value)} /> },
            { label: t("Row gap"), children: <DatasetNumberInput label={t("Row gap")} value={config("band", "level_gap", timescaleDefaults.level_gap)} min={0} max={100} suffix="px" onChange={(value) => update("band", "level_gap", value)} /> }
          ]} />
          <AppearanceControlRow label={t("Opacity")}>
            <DatasetNumberInput label={t("Opacity")} value={config("band", "opacity", timescaleDefaults.opacity)} min={0} max={1} step={0.05} onChange={(value) => update("band", "opacity", value)} />
          </AppearanceControlRow>
          <CompactRow label={t("Border")}>
            <DatasetSwatch label={t("Border color")} outline value={config("band", "border_color", timescaleDefaults.border_color)} fallback={timescaleDefaults.border_color} onChange={(value) => update("band", "border_color", value)} />
            <DatasetNumberInput label={t("Border width")} value={config("band", "border_width", timescaleDefaults.border_width)} min={0} max={20} step={0.5} suffix="px" onChange={(value) => update("band", "border_width", value)} />
          </CompactRow>
        </div>
      )
    },
    {
      key: "label", label: t("Label"), children: (
        <div className="appearance-form">
          <Checkbox checked={parseDatasetBoolean(config("label", "show_labels", true), true)} onChange={(event) => update("label", "show_labels", event.target.checked)}>{t("Show labels")}</Checkbox>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("label", "label_font_size", timescaleDefaults.label_font_size)} min={1} max={200} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
            {!autoColor && <DatasetSwatch label={t("Color")} value={labelColor} onChange={(value) => update("label", "label_color", value)} />}
          </CompactRow>
          <Checkbox checked={autoColor} onChange={(event) => update("label", "label_color", event.target.checked ? "auto" : "#000000")}>{t("Auto label color")}</Checkbox>
        </div>
      )
    }
  );
  // The axis's grid lines are view settings, shown here too since they go with the bands.
  if (viewSettings) {
    sections.push({
      key: "grid", label: t("Grid"), children: (
        <div className="appearance-form">
          <TimeGridControls {...viewSettings} />
        </div>
      )
    });
  }
}
