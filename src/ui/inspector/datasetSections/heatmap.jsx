import { useRef } from "react";
import { Checkbox, InputNumber, Select, Tooltip } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { translateOptions, useLanguage } from "../../../i18n.jsx";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { colorToHex } from "../../../utils/color.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";
import {
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetSwatch,
  heatmapCellShapeOptions
} from "../datasetControls.jsx";
import { parseDatasetBoolean } from "../../../datasets/config.js";

// The middle of the dataset's values, offered as the threshold when it is first turned on.
function middleValue(dataset) {
  const values = (dataset.rows || []).flatMap((row) => Object.values(row.values || {})).filter(Number.isFinite);
  if (!values.length) return 0.5;
  return Number(((arrayMin(values) + arrayMax(values)) / 2).toPrecision(3));
}

// binary_threshold with a checkbox: off removes it, so cells show their own values again. The
// last value is remembered while the panel is open, so turning it back on restores it.
function BinaryThresholdControl({ dataset, value, onChange }) {
  const { t } = useLanguage();
  const enabled = Number.isFinite(value);
  const lastValue = useRef(enabled ? value : null);
  if (enabled) lastValue.current = value;
  return (
    <AppearanceControlRow label={
      <Checkbox
        className="dataset-row-checkbox"
        checked={enabled}
        onChange={(event) => onChange(event.target.checked ? lastValue.current ?? middleValue(dataset) : undefined)}
      >
        {/* Tooltips render outside #root, so their text is translated here. */}
        <Tooltip title={t("Shows each cell as 1 when its value is above the threshold and 0 otherwise, so the heatmap only tells which values pass it. Turn off to show the values themselves.")}>
          <span className="binary-threshold-text">{t("Binary threshold")}</span>
        </Tooltip>
      </Checkbox>
    }>
      <InputNumber
        aria-label={t("Binary threshold")}
        value={enabled ? value : lastValue.current ?? undefined}
        disabled={!enabled}
        step={0.1}
        onChange={(next) => {
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </AppearanceControlRow>
  );
}

// background_color with a checkbox: off removes it, so no background is drawn behind the cells.
// The last color is remembered while the panel is open, so turning it back on restores it.
function HeatmapBackgroundControl({ value, onChange }) {
  const { t } = useLanguage();
  const color = String(value || "").trim();
  const enabled = Boolean(color);
  const lastColor = useRef(enabled ? color : "#ffffff");
  if (enabled) lastColor.current = color;
  return (
    <AppearanceControlRow label={
      <Checkbox className="dataset-row-checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked ? lastColor.current : undefined)}>
        {t("Background")}
      </Checkbox>
    }>
      <FloatingStyleColorPicker
        value={enabled ? color : lastColor.current}
        disabled={!enabled}
        showText
        onChangeComplete={(next) => onChange(colorToHex(next, lastColor.current))}
      />
    </AppearanceControlRow>
  );
}

// Settings sections for a heatmap dataset.
export function addHeatmapSections({ commonName, config, dataset, marginControl, sections, update, t }) {
  if (dataset.type === "HEATMAP") {
    const shape = config("cell", "shape", "rectangle");
    const hasMidColor = Boolean(config("cell", "color_mid", ""));
    sections.push(
      { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}{marginControl}<HeatmapBackgroundControl value={config("general", "background_color", undefined)} onChange={(value) => update("general", "background_color", value)} /></div> },
      {
        key: "value", label: t("Values"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("value", "show_values", false), false)} onChange={(event) => update("value", "show_values", event.target.checked)}>{t("Show values")}</Checkbox>
            <DatasetNumberControl label={t("Round digits")} value={config("value", "round_values", undefined)} min={0} max={12} placeholder={t("Off")} onChange={(value) => update("value", "round_values", value)} />
            <Checkbox checked={parseDatasetBoolean(config("value", "values_sci_notation", false), false)} onChange={(event) => update("value", "values_sci_notation", event.target.checked)}>{t("Scientific notation")}</Checkbox>
            <BinaryThresholdControl dataset={dataset} value={config("value", "binary_threshold", undefined)} onChange={(value) => update("value", "binary_threshold", value)} />
            <Checkbox checked={parseDatasetBoolean(config("value", "value_auto_color", true), true)} onChange={(event) => update("value", "value_auto_color", event.target.checked)}>{t("Automatic text color")}</Checkbox>
          </div>
        )
      },
      {
        key: "cell", label: t("Cells"), children: (
          <div className="appearance-form">
            <AppearanceControlRow label={t("Shape")}><Select value={shape} options={translateOptions(heatmapCellShapeOptions, t)} onChange={(value) => update("cell", "shape", value)} /></AppearanceControlRow>
            {["rectangle", "rectangle_rounded"].includes(shape) && <DatasetNumberControl label={t("Width factor")} value={config("cell", "width_factor", 1)} min={0.1} step={0.1} onChange={(value) => update("cell", "width_factor", value)} />}
            <FieldPair items={[
              { label: t("Column spacing"), children: <DatasetNumberInput label={t("Column spacing")} value={config("cell", "col_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "col_spacing", value)} /> },
              { label: t("Row spacing"), children: <DatasetNumberInput label={t("Row spacing")} value={config("cell", "row_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "row_spacing", value)} /> }
            ]} />
            {/* Minimum, optional midpoint, maximum, and the color for missing values. */}
            <CompactRow label={t("Colors")}>
              <DatasetSwatch label={t("Minimum color")} value={config("cell", "color_min", "#DAEAD2")} onChange={(value) => update("cell", "color_min", value)} />
              {hasMidColor && <DatasetSwatch label={t("Midpoint color")} value={config("cell", "color_mid", "#ffffff")} onChange={(value) => update("cell", "color_mid", value)} />}
              <DatasetSwatch label={t("Maximum color")} value={config("cell", "color_max", dataset.color || "#C10077")} onChange={(value) => update("cell", "color_max", value)} />
              <DatasetSwatch label={t("NaN color")} value={config("cell", "color_nan", "#000000")} onChange={(value) => update("cell", "color_nan", value)} />
            </CompactRow>
            <Checkbox checked={hasMidColor} onChange={(event) => update("cell", "color_mid", event.target.checked ? "#ffffff" : undefined)}>{t("Use midpoint color")}</Checkbox>
            <CompactRow label={t("Border")}>
              <DatasetNumberInput label={t("Border width")} value={config("cell", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("cell", "border_width", value)} />
              <DatasetSwatch label={t("Border color")} outline value={config("cell", "border_color", "#000000")} onChange={(value) => update("cell", "border_color", value)} />
            </CompactRow>
          </div>
        )
      },
      {
        key: "colname", label: t("Column labels"), children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("colname", "show_colname", true), true)} onChange={(event) => update("colname", "show_colname", event.target.checked)}>{t("Show column labels")}</Checkbox>
            <CompactRow label={t("Text")}>
              <DatasetNumberInput label={t("Font size")} value={config("colname", "colname_size", 10)} min={1} suffix="px" onChange={(value) => update("colname", "colname_size", value)} />
              <DatasetSwatch label={t("Color")} value={config("colname", "colname_color", "#000000")} onChange={(value) => update("colname", "colname_color", value)} />
            </CompactRow>
            <AppearanceControlRow label={t("Position")}><Select value={config("colname", "colname_position", "top")} options={[{ value: "top", label: t("Top") }, { value: "bottom", label: t("Bottom") }]} onChange={(value) => update("colname", "colname_position", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: t("Rotation"), children: <DatasetNumberInput label={t("Rotation")} value={config("colname", "colname_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("colname", "colname_rotation", value)} /> },
              { label: t("Distance"), children: <DatasetNumberInput label={t("Distance")} value={config("colname", "colname_distance", 8)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_distance", value)} /> }
            ]} />
            <FieldPair items={[
              { label: t("Offset X"), children: <DatasetNumberInput label={t("Offset X")} value={config("colname", "colname_offset_x", 0)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_offset_x", value)} /> },
              { label: t("Offset Y"), children: <DatasetNumberInput label={t("Offset Y")} value={config("colname", "colname_offset_y", 0)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_offset_y", value)} /> }
            ]} />
          </div>
        )
      }
    );
  }
}
