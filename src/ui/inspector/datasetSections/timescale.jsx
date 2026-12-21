import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { DatasetNumberControl, DatasetNumberInput, DatasetOptionalRow, DatasetSwatch } from "../datasetControls.jsx";
import { timescaleDefaults } from "../../../datasets/timescale.js";
import { msg, translateOptions } from "../../../i18n.jsx";
import { TimeGridControls } from "../timeTreeSection.jsx";

const positionOptions = [
  { value: "below", label: msg("Below") },
  { value: "above", label: msg("Above") },
  { value: "behind", label: msg("Behind") }
];

// Settings of a timescale dataset (bands drawn with the time axis): the bands, their labels and
// the axis's grid lines.
export function addTimescaleSections({ config, dataset, sections, showToggle, update, t, viewSettings }) {
  if (dataset.type !== "TIMESCALE") return;
  const labelColor = String(config("label", "label_color", timescaleDefaults.label_color) || "auto");
  const autoColor = labelColor.toLowerCase() === "auto";
  sections.push(
    {
      key: "band", label: t("Bands"), children: (
        <>
          <p className="inspector-note">{t("Bands are drawn with the time axis: turn it on in the Time Tree section.")}</p>
          <AppearanceControlRow label={t("Position")}>
            <Select value={String(config("band", "position", timescaleDefaults.position)).toLowerCase()} options={translateOptions(positionOptions, t)} onChange={(value) => update("band", "position", value)} />
          </AppearanceControlRow>
          <DatasetNumberControl label={t("Row height")} value={config("band", "band_height", timescaleDefaults.band_height)} min={1} max={200} suffix="px" onChange={(value) => update("band", "band_height", value)} />
          <DatasetNumberControl label={t("Row gap")} value={config("band", "level_gap", timescaleDefaults.level_gap)} min={0} max={100} suffix="px" onChange={(value) => update("band", "level_gap", value)} />
          <DatasetNumberControl label={t("Opacity")} value={config("band", "opacity", timescaleDefaults.opacity)} min={0} max={1} step={0.05} onChange={(value) => update("band", "opacity", value)} />
          <CompactRow label={t("Border")}>
            <DatasetNumberInput label={t("Border width")} value={config("band", "border_width", timescaleDefaults.border_width)} min={0} max={20} step={0.5} suffix="px" onChange={(value) => update("band", "border_width", value)} />
            <DatasetSwatch label={t("Border color")} outline value={config("band", "border_color", timescaleDefaults.border_color)} fallback={timescaleDefaults.border_color} onChange={(value) => update("band", "border_color", value)} />
          </CompactRow>
        </>
      )
    },
    {
      key: "label", label: t("Label"), toggle: showToggle("label", "show_labels", true, t("Show labels")), children: (
        <>
          <DatasetNumberControl label={t("Font size")} value={config("label", "label_font_size", timescaleDefaults.label_font_size)} min={1} max={200} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
          <DatasetOptionalRow label={t("Color")} checked={!autoColor} onChange={(checked) => update("label", "label_color", checked ? "#000000" : "auto")}>
            {autoColor
              ? <span className="dataset-optional-hint">{t("Auto label color")}</span>
              : <DatasetSwatch label={t("Color")} value={labelColor} onChange={(value) => update("label", "label_color", value)} />}
          </DatasetOptionalRow>
        </>
      )
    }
  );
  // The axis's grid lines are view settings, shown here too since they go with the bands.
  if (viewSettings) {
    sections.push({
      key: "grid",
      label: t("Grid"),
      toggle: {
        label: t("Show grid with the axis"),
        checked: Boolean(viewSettings.settings.showTimeGrid),
        onChange: (showTimeGrid) => viewSettings.update({ showTimeGrid })
      },
      children: <TimeGridControls {...viewSettings} inCard />
    });
  }
}
