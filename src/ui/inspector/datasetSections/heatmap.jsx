import { useRef } from "react";
import { Checkbox, InputNumber, Select, Tooltip } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { useLanguage } from "../../../i18n.jsx";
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
          <span className="binary-threshold-text">Binary threshold</span>
        </Tooltip>
      </Checkbox>
    }>
      <InputNumber
        aria-label="Binary threshold"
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
  const color = String(value || "").trim();
  const enabled = Boolean(color);
  const lastColor = useRef(enabled ? color : "#ffffff");
  if (enabled) lastColor.current = color;
  return (
    <AppearanceControlRow label={
      <Checkbox className="dataset-row-checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked ? lastColor.current : undefined)}>
        Background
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
export function addHeatmapSections({ commonName, config, dataset, marginControl, sections, update }) {
  if (dataset.type === "HEATMAP") {
    const shape = config("cell", "shape", "rectangle");
    const hasMidColor = Boolean(config("cell", "color_mid", ""));
    sections.push(
      { key: "general", label: "General", children: <div className="appearance-form">{commonName}{marginControl}<HeatmapBackgroundControl value={config("general", "background_color", undefined)} onChange={(value) => update("general", "background_color", value)} /></div> },
      {
        key: "value", label: "Values", children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("value", "show_values", false), false)} onChange={(event) => update("value", "show_values", event.target.checked)}>Show values</Checkbox>
            <DatasetNumberControl label="Round digits" value={config("value", "round_values", undefined)} min={0} max={12} placeholder="Off" onChange={(value) => update("value", "round_values", value)} />
            <Checkbox checked={parseDatasetBoolean(config("value", "values_sci_notation", false), false)} onChange={(event) => update("value", "values_sci_notation", event.target.checked)}>Scientific notation</Checkbox>
            <BinaryThresholdControl dataset={dataset} value={config("value", "binary_threshold", undefined)} onChange={(value) => update("value", "binary_threshold", value)} />
            <Checkbox checked={parseDatasetBoolean(config("value", "value_auto_color", true), true)} onChange={(event) => update("value", "value_auto_color", event.target.checked)}>Automatic text color</Checkbox>
          </div>
        )
      },
      {
        key: "cell", label: "Cells", children: (
          <div className="appearance-form">
            <AppearanceControlRow label="Shape"><Select value={shape} options={heatmapCellShapeOptions} onChange={(value) => update("cell", "shape", value)} /></AppearanceControlRow>
            {["rectangle", "rectangle_rounded"].includes(shape) && <DatasetNumberControl label="Width factor" value={config("cell", "width_factor", 1)} min={0.1} step={0.1} onChange={(value) => update("cell", "width_factor", value)} />}
            <FieldPair items={[
              { label: "Column spacing", children: <DatasetNumberInput label="Column spacing" value={config("cell", "col_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "col_spacing", value)} /> },
              { label: "Row spacing", children: <DatasetNumberInput label="Row spacing" value={config("cell", "row_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "row_spacing", value)} /> }
            ]} />
            {/* Minimum, optional midpoint, maximum, and the color for missing values. */}
            <CompactRow label="Colors">
              <DatasetSwatch label="Minimum color" value={config("cell", "color_min", "#DAEAD2")} onChange={(value) => update("cell", "color_min", value)} />
              {hasMidColor && <DatasetSwatch label="Midpoint color" value={config("cell", "color_mid", "#ffffff")} onChange={(value) => update("cell", "color_mid", value)} />}
              <DatasetSwatch label="Maximum color" value={config("cell", "color_max", dataset.color || "#C10077")} onChange={(value) => update("cell", "color_max", value)} />
              <DatasetSwatch label="NaN color" value={config("cell", "color_nan", "#000000")} onChange={(value) => update("cell", "color_nan", value)} />
            </CompactRow>
            <Checkbox checked={hasMidColor} onChange={(event) => update("cell", "color_mid", event.target.checked ? "#ffffff" : undefined)}>Use midpoint color</Checkbox>
            <CompactRow label="Border">
              <DatasetNumberInput label="Border width" value={config("cell", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("cell", "border_width", value)} />
              <DatasetSwatch label="Border color" outline value={config("cell", "border_color", "#000000")} onChange={(value) => update("cell", "border_color", value)} />
            </CompactRow>
          </div>
        )
      },
      {
        key: "colname", label: "Column labels", children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("colname", "show_colname", true), true)} onChange={(event) => update("colname", "show_colname", event.target.checked)}>Show column labels</Checkbox>
            <CompactRow label="Text">
              <DatasetNumberInput label="Font size" value={config("colname", "colname_size", 10)} min={1} suffix="px" onChange={(value) => update("colname", "colname_size", value)} />
              <DatasetSwatch label="Color" value={config("colname", "colname_color", "#000000")} onChange={(value) => update("colname", "colname_color", value)} />
            </CompactRow>
            <AppearanceControlRow label="Position"><Select value={config("colname", "colname_position", "top")} options={[{ value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }]} onChange={(value) => update("colname", "colname_position", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: "Rotation", children: <DatasetNumberInput label="Rotation" value={config("colname", "colname_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("colname", "colname_rotation", value)} /> },
              { label: "Shift", children: <DatasetNumberInput label="Shift" value={config("colname", "colname_shift", 0)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_shift", value)} /> }
            ]} />
            <FieldPair items={[
              { label: "Distance", children: <DatasetNumberInput label="Distance" value={config("colname", "colname_distance", 8)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_distance", value)} /> }
            ]} />
          </div>
        )
      }
    );
  }
}
