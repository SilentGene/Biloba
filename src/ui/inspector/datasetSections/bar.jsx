import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import {
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetPaletteEditor,
  DatasetSwatch,
  barAxisPositionOptions,
  barStyleOptions,
  barValuePositionOptions
} from "../datasetControls.jsx";
import { barColorPalette, barStyle, parseDatasetBoolean } from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings sections for a bar chart dataset.
export function addBarSections({ commonName, config, dataset, labelControls, marginControl, sections, update, t }) {
  if (dataset.type === "BAR") {
    sections.push(
      { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}{marginControl}<AppearanceControlRow label={t("Style")}><Select value={barStyle(dataset)} options={translateOptions(barStyleOptions, t)} onChange={(value) => update("general", "bar_style", value)} /></AppearanceControlRow></div> },
      {
        key: "value", label: t("Values"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("value", "show_values", false), false)} onChange={(event) => update("value", "show_values", event.target.checked)}>{t("Show values")}</Checkbox>
            <CompactRow label={t("Text")}>
              <DatasetNumberInput label={t("Font size")} value={config("value", "value_font_size", 10)} min={1} suffix="px" onChange={(value) => update("value", "value_font_size", value)} />
              <DatasetSwatch label={t("Color")} value={config("value", "value_color", "#000000")} onChange={(value) => update("value", "value_color", value)} />
            </CompactRow>
            <Checkbox checked={parseDatasetBoolean(config("value", "value_color_auto", true), true)} onChange={(event) => update("value", "value_color_auto", event.target.checked)}>{t("Automatic text color")}</Checkbox>
            <AppearanceControlRow label={t("Position")}><Select value={config("value", "value_position", "inside-center")} options={translateOptions(barValuePositionOptions, t)} onChange={(value) => update("value", "value_position", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: t("Rotation"), children: <DatasetNumberInput label={t("Rotation")} value={config("value", "value_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("value", "value_rotation", value)} /> }
            ]} />
            <FieldPair items={[
              { label: t("Offset X"), children: <DatasetNumberInput label={t("Offset X")} value={config("value", "value_offset_x", 0)} step={0.5} suffix="px" onChange={(value) => update("value", "value_offset_x", value)} /> },
              { label: t("Offset Y"), children: <DatasetNumberInput label={t("Offset Y")} value={config("value", "value_offset_y", 0)} step={0.5} suffix="px" onChange={(value) => update("value", "value_offset_y", value)} /> }
            ]} />
            <DatasetNumberControl label={t("Round digits")} value={config("value", "round_values", undefined)} min={0} max={12} placeholder={t("Off")} onChange={(value) => update("value", "round_values", value)} />
          </div>
        )
      },
      {
        key: "bar", label: t("Bars"), children: (
          <div className="appearance-form">
            <FieldPair items={[
              { label: t("Height factor"), children: <DatasetNumberInput label={t("Height factor")} value={config("bar", "height_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("bar", "height_factor", value)} /> },
              { label: t("Width factor"), children: <DatasetNumberInput label={t("Width factor")} value={config("bar", "width_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("bar", "width_factor", value)} /> }
            ]} />
            <CompactRow label={t("Border")}>
              <DatasetNumberInput label={t("Border width")} value={config("bar", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("bar", "border_width", value)} />
              <DatasetSwatch label={t("Border color")} outline value={config("bar", "border_color", "#000000")} onChange={(value) => update("bar", "border_color", value)} />
            </CompactRow>
            <Checkbox checked={parseDatasetBoolean(config("bar", "show_baseline", true), true)} onChange={(event) => update("bar", "show_baseline", event.target.checked)}>{t("Show baseline")}</Checkbox>
            <Checkbox checked={parseDatasetBoolean(config("bar", "show_y_axis", false), false)} onChange={(event) => update("bar", "show_y_axis", event.target.checked)}>{t("Show Y axis")}</Checkbox>
            <AppearanceControlRow label={t("Y axis position")}><Select value={config("bar", "y_axis_position", "bottom") === "top" ? "top" : "bottom"} disabled={!parseDatasetBoolean(config("bar", "show_y_axis", false), false)} options={translateOptions(barAxisPositionOptions, t)} onChange={(value) => update("bar", "y_axis_position", value)} /></AppearanceControlRow>
            <Checkbox checked={parseDatasetBoolean(config("bar", "show_grid", false), false)} onChange={(event) => update("bar", "show_grid", event.target.checked)}>{t("Show grid lines")}</Checkbox>
            <AppearanceControlRow label={t("Color palette")}><DatasetPaletteEditor values={config("bar", "color_palette", barColorPalette())} onChange={(value) => update("bar", "color_palette", value)} /></AppearanceControlRow>
          </div>
        )
      },
      { key: "label", label: t("Labels"), children: labelControls() }
    );
  }
}
