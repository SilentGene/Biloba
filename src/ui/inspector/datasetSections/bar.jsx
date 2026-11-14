import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import {
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetPaletteEditor,
  DatasetSwatch,
  barStyleOptions,
  barValuePositionOptions
} from "../datasetControls.jsx";
import { barColorPalette, barStyle, parseDatasetBoolean } from "../../../datasets/config.js";

// Settings sections for a bar chart dataset.
export function addBarSections({ commonName, config, dataset, labelControls, marginControl, sections, update }) {
  if (dataset.type === "BAR") {
    sections.push(
      { key: "general", label: "General", children: <div className="appearance-form">{commonName}{marginControl}<AppearanceControlRow label="Style"><Select value={barStyle(dataset)} options={barStyleOptions} onChange={(value) => update("general", "bar_style", value)} /></AppearanceControlRow></div> },
      {
        key: "value", label: "Values", children: (
          <div className="appearance-form">
            <Checkbox checked={parseDatasetBoolean(config("value", "show_values", false), false)} onChange={(event) => update("value", "show_values", event.target.checked)}>Show values</Checkbox>
            <CompactRow label="Text">
              <DatasetNumberInput label="Font size" value={config("value", "value_font_size", 10)} min={1} suffix="px" onChange={(value) => update("value", "value_font_size", value)} />
              <DatasetSwatch label="Color" value={config("value", "value_color", "#000000")} onChange={(value) => update("value", "value_color", value)} />
            </CompactRow>
            <Checkbox checked={parseDatasetBoolean(config("value", "value_color_auto", true), true)} onChange={(event) => update("value", "value_color_auto", event.target.checked)}>Automatic text color</Checkbox>
            <AppearanceControlRow label="Position"><Select value={config("value", "value_position", "inside-center")} options={barValuePositionOptions} onChange={(value) => update("value", "value_position", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: "Rotation", children: <DatasetNumberInput label="Rotation" value={config("value", "value_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update("value", "value_rotation", value)} /> },
              { label: "Shift", children: <DatasetNumberInput label="Shift" value={config("value", "value_shift", 0)} step={0.5} suffix="px" onChange={(value) => update("value", "value_shift", value)} /> }
            ]} />
            <DatasetNumberControl label="Round digits" value={config("value", "round_values", undefined)} min={0} max={12} placeholder="Off" onChange={(value) => update("value", "round_values", value)} />
          </div>
        )
      },
      {
        key: "bar", label: "Bars", children: (
          <div className="appearance-form">
            <FieldPair items={[
              { label: "Maximum width", children: <DatasetNumberInput label="Maximum width" value={config("bar", "max_width", undefined)} min={1} placeholder="Auto" suffix="px" onChange={(value) => update("bar", "max_width", value)} /> },
              { label: "Height factor", children: <DatasetNumberInput label="Height factor" value={config("bar", "height_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("bar", "height_factor", value)} /> }
            ]} />
            <CompactRow label="Border">
              <DatasetNumberInput label="Border width" value={config("bar", "border_width", 0)} min={0} step={0.5} suffix="px" onChange={(value) => update("bar", "border_width", value)} />
              <DatasetSwatch label="Border color" outline value={config("bar", "border_color", "#000000")} onChange={(value) => update("bar", "border_color", value)} />
            </CompactRow>
            <Checkbox checked={parseDatasetBoolean(config("bar", "show_y_axis", true), true)} onChange={(event) => update("bar", "show_y_axis", event.target.checked)}>Show Y axis</Checkbox>
            <AppearanceControlRow label="Color palette"><DatasetPaletteEditor values={config("bar", "color_palette", barColorPalette())} onChange={(value) => update("bar", "color_palette", value)} /></AppearanceControlRow>
          </div>
        )
      },
      { key: "label", label: "Labels", children: labelControls() }
    );
  }
}
