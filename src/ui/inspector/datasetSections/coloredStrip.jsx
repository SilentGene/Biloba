import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { DatasetNumberControl, DatasetNumberInput, DatasetOffsetRow, DatasetSwatch, DatasetToggleRow } from "../datasetControls.jsx";
import {
  coloredStripLabelPositionOptions,
  coloredStripStartOptions,
  coloredStripStartPosition,
  coloredStripStyle,
  coloredStripStyleOptions,
  defaultColoredStripWidth
} from "../../../datasets/config.js";
import { translateOptions } from "../../../i18n.jsx";

// Settings of a colored strip dataset: where it goes, the strip, its labels and its name.
export function addColoredStripSections({ config, dataset, flag, marginControl, sections, showToggle, update, t }) {
  if (dataset.type !== "COLORED_STRIP") return;
  const style = coloredStripStyle(dataset.config?.general, dataset.config?.strip);
  const startPosition = coloredStripStartPosition(dataset.config?.general);
  sections.push(
    {
      key: "general", label: t("General"), children: (
        <>
          {marginControl}
          <AppearanceControlRow label={t("Style")}><Select value={style} options={translateOptions(coloredStripStyleOptions, t)} onChange={(value) => update("general", "strip_style", value)} /></AppearanceControlRow>
          <AppearanceControlRow label={t("Start position")}><Select value={startPosition} options={coloredStripStartOptions} onChange={(value) => update("general", "start_position", value)} /></AppearanceControlRow>
        </>
      )
    },
    {
      key: "strip", label: t("Strip"), children: (
        <>
          <DatasetNumberControl label={t("Width")} value={config("strip", "strip_width", defaultColoredStripWidth)} min={1} step={1} suffix="px" onChange={(value) => update("strip", "strip_width", value)} />
          {style === "box" ? (
            <CompactRow label={t("Border")}>
              <DatasetNumberInput label={t("Border width")} value={config("strip", "box_border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("strip", "box_border_width", value)} />
              <DatasetSwatch label={t("Border color")} outline value={config("strip", "box_border_color", "#000000")} onChange={(value) => update("strip", "box_border_color", value)} />
            </CompactRow>
          ) : <DatasetNumberControl label={t("Line width")} value={config("strip", "line_width", 2)} min={1} step={0.5} suffix="px" onChange={(value) => update("strip", "line_width", value)} />}
        </>
      )
    },
    {
      key: "label", label: t("Label"), toggle: showToggle("label", "show_labels", true, t("Show labels")), children: (
        <>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("label", "label_font_size", 10)} min={1} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
            <DatasetSwatch label={t("Color")} value={config("label", "label_color", "#000000")} onChange={(value) => update("label", "label_color", value)} />
          </CompactRow>
          <DatasetToggleRow label={t("Automatic text color")} checked={flag("label", "label_color_auto", false)} onChange={(checked) => update("label", "label_color_auto", checked)} />
          <AppearanceControlRow label={t("Position")}><Select value={config("label", "label_position", "inside")} options={translateOptions(coloredStripLabelPositionOptions, t)} onChange={(value) => update("label", "label_position", value)} /></AppearanceControlRow>
          <DatasetNumberControl label={t("Rotation")} value={config("label", "label_rotation", 90)} min={-360} max={360} suffix="°" onChange={(value) => update("label", "label_rotation", value)} />
          <DatasetOffsetRow
            x={config("label", "label_offset_x", 0)}
            y={config("label", "label_offset_y", 0)}
            onChangeX={(value) => update("label", "label_offset_x", value)}
            onChangeY={(value) => update("label", "label_offset_y", value)}
          />
        </>
      )
    },
    {
      key: "title", label: t("Dataset name"), toggle: showToggle("title", "show_name", false, t("Show dataset name")), children: (
        <>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("title", "name_font_size", 10)} min={1} max={200} suffix="px" onChange={(value) => update("title", "name_font_size", value)} />
            <DatasetSwatch label={t("Color")} value={config("title", "name_color", "#000000")} onChange={(value) => update("title", "name_color", value)} />
          </CompactRow>
          <DatasetNumberControl label={t("Rotation")} value={config("title", "name_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("title", "name_rotation", value)} />
          <DatasetOffsetRow
            x={config("title", "name_offset_x", 0)}
            y={config("title", "name_offset_y", 0)}
            onChangeX={(value) => update("title", "name_offset_x", value)}
            onChangeY={(value) => update("title", "name_offset_y", value)}
          />
        </>
      )
    }
  );
}
