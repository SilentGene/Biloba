import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { DatasetNumberControl, DatasetNumberInput, DatasetSwatch } from "../datasetControls.jsx";
import {
  coloredStripLabelPositionOptions,
  coloredStripStartOptions,
  coloredStripStartPosition,
  coloredStripStyle,
  coloredStripStyleOptions,
  defaultColoredStripWidth,
  parseDatasetBoolean
} from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings sections for a colored strip dataset.
export function addColoredStripSections({ commonName, config, dataset, marginControl, sections, update, t }) {
  if (dataset.type === "COLORED_STRIP") {
    const style = coloredStripStyle(dataset.config?.general, dataset.config?.strip);
    const startPosition = coloredStripStartPosition(dataset.config?.general);
    sections.push(
      {
        key: "general", label: t("General"), children: (
          <div className="appearance-form">
            {commonName}{marginControl}
            <AppearanceControlRow label={t("Style")}><Select value={style} options={translateOptions(coloredStripStyleOptions, t)} onChange={(value) => update("general", "strip_style", value)} /></AppearanceControlRow>
            <AppearanceControlRow label={t("Start position")}><Select value={startPosition} options={coloredStripStartOptions} onChange={(value) => update("general", "start_position", value)} /></AppearanceControlRow>
          </div>
        )
      },
      {
        key: "strip", label: t("Strip"), children: (
          <div className="appearance-form">
            <DatasetNumberControl label={t("Width")} value={config("strip", "strip_width", defaultColoredStripWidth)} min={1} step={1} suffix="px" onChange={(value) => update("strip", "strip_width", value)} />
            {style === "box" ? <>
              <CompactRow label={t("Border")}>
                <DatasetNumberInput label={t("Border width")} value={config("strip", "box_border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("strip", "box_border_width", value)} />
                <DatasetSwatch label={t("Border color")} outline value={config("strip", "box_border_color", "#000000")} onChange={(value) => update("strip", "box_border_color", value)} />
              </CompactRow>
            </> : <DatasetNumberControl label={t("Line width")} value={config("strip", "line_width", 2)} min={1} step={0.5} suffix="px" onChange={(value) => update("strip", "line_width", value)} />}
          </div>
        )
      },
      {
        key: "label", label: t("Label"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("label", "show_labels", true), true)} onChange={(event) => update("label", "show_labels", event.target.checked)}>{t("Show labels")}</Checkbox>
            <CompactRow label={t("Text")}>
              <DatasetNumberInput label={t("Font size")} value={config("label", "label_font_size", 10)} min={1} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
              <DatasetSwatch label={t("Color")} value={config("label", "label_color", "#000000")} onChange={(value) => update("label", "label_color", value)} />
            </CompactRow>
            <Checkbox checked={parseDatasetBoolean(config("label", "label_color_auto", false), false)} onChange={(event) => update("label", "label_color_auto", event.target.checked)}>{t("Automatic text color")}</Checkbox>
            <AppearanceControlRow label={t("Position")}><Select value={config("label", "label_position", "inside")} options={translateOptions(coloredStripLabelPositionOptions, t)} onChange={(value) => update("label", "label_position", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: t("Rotation"), children: <DatasetNumberInput label={t("Rotation")} value={config("label", "label_rotation", 90)} min={-360} max={360} suffix="°" onChange={(value) => update("label", "label_rotation", value)} /> }
            ]} />
            <FieldPair items={[
              { label: t("Offset X"), children: <DatasetNumberInput label={t("Offset X")} value={config("label", "label_offset_x", 0)} step={0.5} suffix="px" onChange={(value) => update("label", "label_offset_x", value)} /> },
              { label: t("Offset Y"), children: <DatasetNumberInput label={t("Offset Y")} value={config("label", "label_offset_y", 0)} step={0.5} suffix="px" onChange={(value) => update("label", "label_offset_y", value)} /> }
            ]} />
          </div>
        )
      },
      {
        key: "title", label: t("Dataset name"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("title", "show_name", false), false)} onChange={(event) => update("title", "show_name", event.target.checked)}>{t("Show dataset name")}</Checkbox>
            <CompactRow label={t("Text")}>
              <DatasetNumberInput label={t("Font size")} value={config("title", "name_font_size", 10)} min={1} max={200} suffix="px" onChange={(value) => update("title", "name_font_size", value)} />
              <DatasetSwatch label={t("Color")} value={config("title", "name_color", "#000000")} onChange={(value) => update("title", "name_color", value)} />
            </CompactRow>
            <FieldPair items={[
              { label: t("Rotation"), children: <DatasetNumberInput label={t("Rotation")} value={config("title", "name_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("title", "name_rotation", value)} /> }
            ]} />
            <FieldPair items={[
              { label: t("Offset X"), children: <DatasetNumberInput label={t("Offset X")} value={config("title", "name_offset_x", 0)} step={0.5} suffix="px" onChange={(value) => update("title", "name_offset_x", value)} /> },
              { label: t("Offset Y"), children: <DatasetNumberInput label={t("Offset Y")} value={config("title", "name_offset_y", 0)} step={0.5} suffix="px" onChange={(value) => update("title", "name_offset_y", value)} /> }
            ]} />
          </div>
        )
      }
    );
  }
}
