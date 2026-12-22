import { Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl, DatasetOffsetRow, DatasetToggleRow } from "../datasetControls.jsx";
import {
  coloredRangeScopeOptions,
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize
} from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings of a colored range dataset: the range, its border and its label.
export function addColoredRangeSections({ config, dataset, flag, sections, showToggle, update, t }) {
  if (dataset.type !== "COLORED_RANGE") return;
  const color = config("range", "color", "#d79a27");
  sections.push(
    {
      key: "range", label: t("Range"), children: (
        <>
          <AppearanceControlRow label={t("Scope")}><Select value={String(config("range", "scope", "clade")).toLowerCase()} options={translateOptions(coloredRangeScopeOptions, t)} onChange={(value) => update("range", "scope", value)} /></AppearanceControlRow>
          <DatasetColorControl label={t("Color")} value={color} onChange={(value) => update("range", "color", value)} />
          <DatasetNumberControl label={t("Fill opacity")} value={config("range", "fill_opacity", defaultColoredRangeFillOpacity)} min={0} max={1} step={0.05} onChange={(value) => update("range", "fill_opacity", value)} />
          <DatasetToggleRow label={t("Rounded corners")} checked={flag("range", "rounded_corner", true)} onChange={(checked) => update("range", "rounded_corner", checked)} />
          <DatasetToggleRow label={t("Gradient fill")} checked={flag("range", "gradient", false)} onChange={(checked) => update("range", "gradient", checked)} />
        </>
      )
    },
    {
      key: "border", label: t("Border"), toggle: showToggle("range", "show_border", true, t("Show border")), children: (
        <>
          <DatasetColorControl label={t("Color")} outline value={config("range", "border_color", color)} onChange={(value) => update("range", "border_color", value)} />
          <DatasetNumberControl label={t("Width")} value={config("range", "border_width", defaultColoredRangeBorderWidth)} min={0} max={100} step={0.5} suffix="px" onChange={(value) => update("range", "border_width", value)} />
          <DatasetNumberControl label={t("Opacity")} value={config("range", "border_opacity", defaultColoredRangeBorderOpacity)} min={0} max={1} step={0.05} onChange={(value) => update("range", "border_opacity", value)} />
        </>
      )
    },
    {
      key: "label", label: t("Label"), toggle: showToggle("label", "show_label", true, t("Show labels")), children: (
        <>
          <DatasetNumberControl label={t("Font size")} value={config("label", "label_font_size", defaultColoredRangeLabelFontSize)} min={1} max={200} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
          <DatasetToggleRow label={t("Edge-aligned labels")} checked={flag("label", "rotate_label", false)} onChange={(checked) => update("label", "rotate_label", checked)} />
          <DatasetOffsetRow
            x={config("label", "label_offset_x", 0)}
            y={config("label", "label_offset_y", 0)}
            onChangeX={(value) => update("label", "label_offset_x", value)}
            onChangeY={(value) => update("label", "label_offset_y", value)}
          />
        </>
      )
    }
  );
}
