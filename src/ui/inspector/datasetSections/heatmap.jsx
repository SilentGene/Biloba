import { useRef } from "react";
import { InputNumber, Select, Tooltip } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { translateOptions, useLanguage } from "../../../i18n.jsx";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { colorToHex } from "../../../utils/color.js";
import { arrayMax, arrayMin } from "../../../utils/numbers.js";
import {
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetOffsetRow,
  DatasetOptionalRow,
  DatasetSwatch,
  DatasetToggleRow,
  heatmapCellShapeOptions
} from "../datasetControls.jsx";

// The middle of the dataset's values, offered as the threshold when it is first turned on.
function middleValue(dataset) {
  const values = (dataset.rows || []).flatMap((row) => Object.values(row.values || {})).filter(Number.isFinite);
  if (!values.length) return 0.5;
  return Number(((arrayMin(values) + arrayMax(values)) / 2).toPrecision(3));
}

// binary_threshold with a switch: off removes it, so cells show their own values again. The
// last value is remembered while the window is open, so turning it back on restores it.
function BinaryThresholdControl({ dataset, value, onChange }) {
  const { t } = useLanguage();
  const enabled = Number.isFinite(value);
  const lastValue = useRef(enabled ? value : null);
  if (enabled) lastValue.current = value;
  return (
    <DatasetOptionalRow
      label={(
        // Tooltips render outside #root, so their text is translated here.
        <Tooltip title={t("Shows each cell as 1 when its value is above the threshold and 0 otherwise, so the heatmap only tells which values pass it. Turn off to show the values themselves.")}>
          <span className="binary-threshold-text">{t("Binary threshold")}</span>
        </Tooltip>
      )}
      checked={enabled}
      onChange={(checked) => onChange(checked ? lastValue.current ?? middleValue(dataset) : undefined)}
    >
      <InputNumber
        aria-label={t("Binary threshold")}
        value={enabled ? value : lastValue.current ?? undefined}
        disabled={!enabled}
        step={0.1}
        onChange={(next) => {
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </DatasetOptionalRow>
  );
}

// background_color with a switch: off removes it, so no background is drawn behind the cells.
// The last color is remembered while the window is open, so turning it back on restores it.
function HeatmapBackgroundControl({ value, onChange }) {
  const { t } = useLanguage();
  const color = String(value || "").trim();
  const enabled = Boolean(color);
  const lastColor = useRef(enabled ? color : "#ffffff");
  if (enabled) lastColor.current = color;
  return (
    <DatasetOptionalRow label={t("Background")} checked={enabled} onChange={(checked) => onChange(checked ? lastColor.current : undefined)}>
      <FloatingStyleColorPicker
        value={enabled ? color : lastColor.current}
        disabled={!enabled}
        showText
        onChangeComplete={(next) => onChange(colorToHex(next, lastColor.current))}
      />
    </DatasetOptionalRow>
  );
}

// The color scale: minimum and maximum around a preview of the gradient, and the optional midpoint.
function HeatmapColorScale({ config, dataset, update }) {
  const { t } = useLanguage();
  const min = config("cell", "color_min", "#DAEAD2");
  const mid = config("cell", "color_mid", "");
  const max = config("cell", "color_max", dataset.color || "#C10077");
  const stops = [min, mid, max].filter(Boolean).join(", ");
  return (
    <>
      <AppearanceControlRow label={t("Range")}>
        <div className="dataset-color-scale">
          <DatasetSwatch label={t("Minimum color")} value={min} onChange={(value) => update("cell", "color_min", value)} />
          <span className="dataset-color-scale-bar" style={{ background: `linear-gradient(90deg, ${stops})` }} aria-hidden="true" />
          <DatasetSwatch label={t("Maximum color")} value={max} onChange={(value) => update("cell", "color_max", value)} />
        </div>
      </AppearanceControlRow>
      <DatasetOptionalRow label={t("Midpoint color")} checked={Boolean(mid)} onChange={(checked) => update("cell", "color_mid", checked ? "#ffffff" : undefined)}>
        {mid && <DatasetSwatch label={t("Midpoint color")} value={mid} fallback="#ffffff" onChange={(value) => update("cell", "color_mid", value)} />}
      </DatasetOptionalRow>
      <AppearanceControlRow label={t("NaN color")}>
        <DatasetSwatch label={t("NaN color")} value={config("cell", "color_nan", "#000000")} onChange={(value) => update("cell", "color_nan", value)} />
      </AppearanceControlRow>
    </>
  );
}

// Settings of a heatmap dataset: where it goes, the cells and their colors, the values written in
// them and the column labels.
export function addHeatmapSections({ config, dataset, flag, marginControl, sections, showToggle, update, t }) {
  if (dataset.type !== "HEATMAP") return;
  const shape = config("cell", "shape", "rectangle");
  sections.push(
    {
      key: "general", label: t("General"), children: (
        <>
          {marginControl}
          <HeatmapBackgroundControl value={config("general", "background_color", undefined)} onChange={(value) => update("general", "background_color", value)} />
        </>
      )
    },
    {
      key: "cell", label: t("Cells"), children: (
        <>
          <AppearanceControlRow label={t("Shape")}><Select value={shape} options={translateOptions(heatmapCellShapeOptions, t)} onChange={(value) => update("cell", "shape", value)} /></AppearanceControlRow>
          {["rectangle", "rectangle_rounded"].includes(shape) && <DatasetNumberControl label={t("Width factor")} value={config("cell", "width_factor", 1)} min={0.1} step={0.1} onChange={(value) => update("cell", "width_factor", value)} />}
          <DatasetNumberControl label={t("Column spacing")} value={config("cell", "col_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "col_spacing", value)} />
          <DatasetNumberControl label={t("Row spacing")} value={config("cell", "row_spacing", 0)} step={0.5} suffix="px" onChange={(value) => update("cell", "row_spacing", value)} />
          <CompactRow label={t("Border")}>
            <DatasetNumberInput label={t("Border width")} value={config("cell", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("cell", "border_width", value)} />
            <DatasetSwatch label={t("Border color")} outline value={config("cell", "border_color", "#000000")} onChange={(value) => update("cell", "border_color", value)} />
          </CompactRow>
        </>
      )
    },
    {
      key: "colors", label: t("Colors"), children: (
        <>
          <HeatmapColorScale config={config} dataset={dataset} update={update} />
          <BinaryThresholdControl dataset={dataset} value={config("value", "binary_threshold", undefined)} onChange={(value) => update("value", "binary_threshold", value)} />
        </>
      )
    },
    {
      key: "value", label: t("Values"), toggle: showToggle("value", "show_values", false, t("Show values")), children: (
        <>
          <DatasetNumberControl label={t("Round digits")} value={config("value", "round_values", undefined)} min={0} max={12} placeholder={t("Off")} onChange={(value) => update("value", "round_values", value)} />
          <DatasetToggleRow label={t("Scientific notation")} checked={flag("value", "values_sci_notation", false)} onChange={(checked) => update("value", "values_sci_notation", checked)} />
          <DatasetToggleRow label={t("Automatic text color")} checked={flag("value", "value_auto_color", true)} onChange={(checked) => update("value", "value_auto_color", checked)} />
        </>
      )
    },
    {
      key: "colname", label: t("Column labels"), toggle: showToggle("colname", "show_colname", true, t("Show column labels")), children: (
        <>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("colname", "colname_size", 10)} min={1} suffix="px" onChange={(value) => update("colname", "colname_size", value)} />
            <DatasetSwatch label={t("Color")} value={config("colname", "colname_color", "#000000")} onChange={(value) => update("colname", "colname_color", value)} />
          </CompactRow>
          <AppearanceControlRow label={t("Position")}><Select value={config("colname", "colname_position", "top")} options={[{ value: "top", label: t("Top") }, { value: "bottom", label: t("Bottom") }]} onChange={(value) => update("colname", "colname_position", value)} /></AppearanceControlRow>
          <DatasetNumberControl label={t("Rotation")} value={config("colname", "colname_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("colname", "colname_rotation", value)} />
          <DatasetNumberControl label={t("Distance")} value={config("colname", "colname_distance", 8)} step={0.5} suffix="px" onChange={(value) => update("colname", "colname_distance", value)} />
          <DatasetOffsetRow
            x={config("colname", "colname_offset_x", 0)}
            y={config("colname", "colname_offset_y", 0)}
            onChangeX={(value) => update("colname", "colname_offset_x", value)}
            onChangeY={(value) => update("colname", "colname_offset_y", value)}
          />
        </>
      )
    }
  );
}
