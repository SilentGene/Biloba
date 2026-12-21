import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import {
  DatasetColumnStyles,
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetOffsetRow,
  DatasetPaletteEditor,
  DatasetSwatch,
  DatasetToggleRow,
  barAxisPositionOptions,
  barStyleOptions,
  barValuePositionOptions
} from "../datasetControls.jsx";
import { barColorPalette, barStyle } from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings of a bar chart dataset: where it goes, the bars and their axis, the color of
// each column, the values written on them and the labels.
export function addBarSections({ config, dataset, flag, labelSection, marginControl, sections, showToggle, update, t }) {
  if (dataset.type !== "BAR") return;
  const showAxis = flag("bar", "show_y_axis", false);
  sections.push(
    {
      key: "general", label: t("General"), children: (
        <>
          {marginControl}
          <AppearanceControlRow label={t("Style")}><Select value={barStyle(dataset)} options={translateOptions(barStyleOptions, t)} onChange={(value) => update("general", "bar_style", value)} /></AppearanceControlRow>
        </>
      )
    },
    {
      key: "bar", label: t("Bars"), children: (
        <>
          <DatasetNumberControl label={t("Height factor")} value={config("bar", "height_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("bar", "height_factor", value)} />
          <DatasetNumberControl label={t("Width factor")} value={config("bar", "width_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("bar", "width_factor", value)} />
          <CompactRow label={t("Border")}>
            <DatasetNumberInput label={t("Border width")} value={config("bar", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("bar", "border_width", value)} />
            <DatasetSwatch label={t("Border color")} outline value={config("bar", "border_color", "#000000")} onChange={(value) => update("bar", "border_color", value)} />
          </CompactRow>
          <DatasetToggleRow label={t("Show baseline")} checked={flag("bar", "show_baseline", true)} onChange={(checked) => update("bar", "show_baseline", checked)} />
          <DatasetToggleRow label={t("Show Y axis")} checked={showAxis} onChange={(checked) => update("bar", "show_y_axis", checked)} />
          <AppearanceControlRow label={t("Y axis position")}><Select value={config("bar", "y_axis_position", "bottom") === "top" ? "top" : "bottom"} disabled={!showAxis} options={translateOptions(barAxisPositionOptions, t)} onChange={(value) => update("bar", "y_axis_position", value)} /></AppearanceControlRow>
          <DatasetToggleRow label={t("Show grid lines")} checked={flag("bar", "show_grid", false)} onChange={(checked) => update("bar", "show_grid", checked)} />
        </>
      )
    },
    {
      key: "columns", label: t("Columns"), children: dataset.columns?.length ? (
        <DatasetColumnStyles columns={dataset.columns} palette={barColorPalette(dataset.config?.bar)} onPaletteChange={(value) => update("bar", "color_palette", value)} />
      ) : (
        <DatasetPaletteEditor values={config("bar", "color_palette", barColorPalette())} onChange={(value) => update("bar", "color_palette", value)} />
      )
    },
    {
      key: "value", label: t("Values"), toggle: showToggle("value", "show_values", false, t("Show values")), children: (
        <>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("value", "value_font_size", 10)} min={1} suffix="px" onChange={(value) => update("value", "value_font_size", value)} />
            <DatasetSwatch label={t("Color")} value={config("value", "value_color", "#000000")} onChange={(value) => update("value", "value_color", value)} />
          </CompactRow>
          <DatasetToggleRow label={t("Automatic text color")} checked={flag("value", "value_color_auto", true)} onChange={(checked) => update("value", "value_color_auto", checked)} />
          <AppearanceControlRow label={t("Position")}><Select value={config("value", "value_position", "inside-center")} options={translateOptions(barValuePositionOptions, t)} onChange={(value) => update("value", "value_position", value)} /></AppearanceControlRow>
          <DatasetNumberControl label={t("Rotation")} value={config("value", "value_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("value", "value_rotation", value)} />
          <DatasetOffsetRow
            x={config("value", "value_offset_x", 0)}
            y={config("value", "value_offset_y", 0)}
            onChangeX={(value) => update("value", "value_offset_x", value)}
            onChangeY={(value) => update("value", "value_offset_y", value)}
          />
          <DatasetNumberControl label={t("Round digits")} value={config("value", "round_values", undefined)} min={0} max={12} placeholder={t("Off")} onChange={(value) => update("value", "round_values", value)} />
        </>
      )
    },
    labelSection()
  );
}
