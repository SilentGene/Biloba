import { Checkbox, Select } from "antd";
import { AppearanceControlRow, FieldPair } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl, DatasetNumberInput } from "../datasetControls.jsx";
import {
  coloredRangeScopeOptions,
  defaultColoredRangeBorderOpacity,
  defaultColoredRangeBorderWidth,
  defaultColoredRangeFillOpacity,
  defaultColoredRangeLabelFontSize,
  parseDatasetBoolean
} from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings sections for a colored range dataset.
export function addColoredRangeSections({ commonName, config, dataset, sections, update, t }) {
  if (dataset.type === "COLORED_RANGE") {
    sections.push(
      { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}</div> },
      {
        key: "range", label: t("Range"), children: (
          <div className="appearance-form">
            <AppearanceControlRow label={t("Scope")}><Select value={String(config("range", "scope", "clade")).toLowerCase()} options={translateOptions(coloredRangeScopeOptions, t)} onChange={(value) => update("range", "scope", value)} /></AppearanceControlRow>
            <DatasetColorControl label={t("Color")} value={config("range", "color", "#d79a27")} onChange={(value) => update("range", "color", value)} />
            <Checkbox checked={parseDatasetBoolean(config("range", "rounded_corner", true), true)} onChange={(event) => update("range", "rounded_corner", event.target.checked)}>{t("Rounded corners")}</Checkbox>
            <Checkbox checked={parseDatasetBoolean(config("range", "gradient", false), false)} onChange={(event) => update("range", "gradient", event.target.checked)}>{t("Gradient fill")}</Checkbox>
            <FieldPair items={[
              { label: t("Fill opacity"), children: <DatasetNumberInput label={t("Fill opacity")} value={config("range", "fill_opacity", defaultColoredRangeFillOpacity)} min={0} max={1} step={0.05} onChange={(value) => update("range", "fill_opacity", value)} /> },
              { label: t("Border opacity"), children: <DatasetNumberInput label={t("Border opacity")} value={config("range", "border_opacity", defaultColoredRangeBorderOpacity)} min={0} max={1} step={0.05} onChange={(value) => update("range", "border_opacity", value)} /> }
            ]} />
            <Checkbox checked={parseDatasetBoolean(config("range", "show_border", true), true)} onChange={(event) => update("range", "show_border", event.target.checked)}>{t("Show border")}</Checkbox>
            <DatasetColorControl label={t("Border color")} value={config("range", "border_color", config("range", "color", "#d79a27"))} onChange={(value) => update("range", "border_color", value)} />
            <DatasetNumberControl label={t("Border width")} value={config("range", "border_width", defaultColoredRangeBorderWidth)} min={0} max={100} step={0.5} suffix="px" onChange={(value) => update("range", "border_width", value)} />
          </div>
        )
      },
      {
        key: "label", label: t("Label"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("label", "show_label", true), true)} onChange={(event) => update("label", "show_label", event.target.checked)}>{t("Show labels")}</Checkbox>
            <DatasetNumberControl label={t("Font size")} value={config("label", "label_font_size", defaultColoredRangeLabelFontSize)} min={1} max={200} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
            <Checkbox checked={parseDatasetBoolean(config("label", "rotate_label", false), false)} onChange={(event) => update("label", "rotate_label", event.target.checked)}>{t("Edge-aligned labels")}</Checkbox>
            <FieldPair items={[
              { label: t("Offset X"), children: <DatasetNumberInput label={t("Offset X")} value={config("label", "label_offset_x", 0)} step={0.5} suffix="px" onChange={(value) => update("label", "label_offset_x", value)} /> },
              { label: t("Offset Y"), children: <DatasetNumberInput label={t("Offset Y")} value={config("label", "label_offset_y", 0)} step={0.5} suffix="px" onChange={(value) => update("label", "label_offset_y", value)} /> }
            ]} />
          </div>
        )
      }
    );
  }
}
