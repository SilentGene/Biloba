import {
  Button,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Tooltip
} from "antd";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { AppearanceControlRow } from "./controls.jsx";
import { FloatingStyleColorPicker } from "../ColorPicker.jsx";
import { colorToHex } from "../../utils/color.js";
import { msg, translateOptions, useLanguage } from "../../i18n.jsx";

export const heatmapCellShapeOptions = [
  { value: "rectangle", label: msg("Rectangle") },
  { value: "rectangle_rounded", label: msg("Rounded rectangle") },
  { value: "square", label: msg("Square") },
  { value: "circle", label: msg("Circle") },
  { value: "triangle", label: msg("Triangle") }
];

export const barStyleOptions = [
  { value: "stacked", label: msg("Stacked") },
  { value: "grouped", label: msg("Grouped") },
  { value: "percent-stacked", label: msg("Percent stacked") },
  { value: "faceted", label: msg("Faceted") }
];

export const barValuePositionOptions = [
  { value: "inside-top", label: msg("Inside Top") },
  { value: "inside-center", label: msg("Inside Center") },
  { value: "inside-bottom", label: msg("Inside Bottom") },
  { value: "outside-top", label: msg("Outside Top") },
  { value: "outside-bottom", label: msg("Outside Bottom") }
];

export const barAxisPositionOptions = [
  { value: "bottom", label: msg("Bottom") },
  { value: "top", label: msg("Top") }
];

export const binaryShapeOptions = [
  { value: "square", label: msg("Square") },
  { value: "circle", label: msg("Circle") },
  { value: "star", label: msg("Star") },
  { value: "triangle-up", label: msg("Triangle Up") },
  { value: "triangle-down", label: msg("Triangle Down") },
  { value: "triangle-left", label: msg("Triangle Left") },
  { value: "triangle-right", label: msg("Triangle Right") },
  { value: "checkmark", label: msg("Checkmark") },
  { value: "cross", label: msg("Cross") },
  { value: "arrow-up", label: msg("Arrow Up") },
  { value: "arrow-down", label: msg("Arrow Down") },
  { value: "arrow-left", label: msg("Arrow Left") },
  { value: "arrow-right", label: msg("Arrow Right") }
];

export function datasetConfigValue(dataset, section, key, fallback) {
  return Object.hasOwn(dataset.config?.[section] || {}, key) ? dataset.config[section][key] : fallback;
}

export function DatasetNameControl({ dataset, onChange }) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(dataset.name || "");
  const invalid = !draft.trim();
  useEffect(() => setDraft(dataset.name || ""), [dataset.id, dataset.name]);
  return (
    <AppearanceControlRow label={t("Name")}>
      <Input
        value={draft}
        status={invalid ? "error" : undefined}
        aria-invalid={invalid}
        onChange={(event) => {
          const value = event.target.value;
          setDraft(value);
          if (value.trim()) onChange(value.trim());
        }}
        onBlur={() => {
          if (invalid) setDraft(dataset.name || "");
        }}
      />
    </AppearanceControlRow>
  );
}

// placeholder: shown while the value is not set (the drawing then uses its own default).
export function DatasetNumberControl({ label, value, onChange, min, max, step = 1, suffix, placeholder }) {
  return (
    <AppearanceControlRow label={label}>
      <Space.Compact block>
        <InputNumber
          value={value}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          onChange={(next) => onChange(next === null ? undefined : next)}
        />
        {suffix && <span className="compact-suffix">{suffix}</span>}
      </Space.Compact>
    </AppearanceControlRow>
  );
}

// A number field without its own row, for use inside compact rows and pairs.
export function DatasetNumberInput({ label, value, onChange, min, max, step = 1, suffix, placeholder }) {
  return (
    <Space.Compact block>
      <InputNumber
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(next) => onChange(next === null ? undefined : next)}
      />
      {suffix && <span className="compact-suffix">{suffix}</span>}
    </Space.Compact>
  );
}

// A color swatch without the hex text, named by its tooltip.
// `outline` draws it as a hollow square (for border colors).
export function DatasetSwatch({ label, value, onChange, fallback = "#000000", outline = false }) {
  return (
    <Tooltip title={label}>
      <span className="swatch-picker" aria-label={label}>
        <FloatingStyleColorPicker value={value || fallback} outline={outline} onChangeComplete={(color) => onChange(colorToHex(color, fallback))} />
      </span>
    </Tooltip>
  );
}

// An on/off setting: its name at the left, a switch at the right end of the row.
export function DatasetToggleRow({ label, checked, onChange, disabled = false }) {
  return (
    <label className={`dataset-toggle-row${disabled ? " is-disabled" : ""}`}>
      <span>{label}</span>
      <Switch size="small" checked={checked} disabled={disabled} onChange={onChange} />
    </label>
  );
}

// Offset X and Y in one row.
export function DatasetOffsetRow({ x, y, onChangeX, onChangeY, step = 0.5 }) {
  const { t } = useLanguage();
  const field = (axis, label, value, onChange) => (
    <Space.Compact block>
      <span className="compact-prefix">{axis}</span>
      <InputNumber aria-label={label} value={value} step={step} onChange={(next) => onChange(next === null ? undefined : next)} />
    </Space.Compact>
  );
  return (
    <AppearanceControlRow label={t("Offset")}>
      <div className="dataset-pair-inputs">
        {field("X", t("Offset X"), x, onChangeX)}
        {field("Y", t("Offset Y"), y, onChangeY)}
      </div>
    </AppearanceControlRow>
  );
}

// A setting that can be left out: a switch, and its value next to it while it is on.
export function DatasetOptionalRow({ label, checked, onChange, children }) {
  return (
    <AppearanceControlRow label={label}>
      <div className="dataset-optional-control">
        <Switch size="small" checked={checked} onChange={onChange} aria-label={typeof label === "string" ? label : undefined} />
        <div className="dataset-optional-value">{children}</div>
      </div>
    </AppearanceControlRow>
  );
}

// `outline` as in DatasetSwatch.
export function DatasetColorControl({ label, value, onChange, fallback = "#000000", outline = false }) {
  return (
    <AppearanceControlRow label={label}>
      <FloatingStyleColorPicker value={value || fallback} outline={outline} showText onChangeComplete={(color) => onChange(colorToHex(color, fallback))} />
    </AppearanceControlRow>
  );
}

// Each value of a list (colors, shapes) for every data column, where the list repeats from its
// start when it is shorter than the columns.
function perColumn(values, count, fallback) {
  const list = Array.isArray(values) && values.length ? values : [fallback];
  return Array.from({ length: count }, (_, index) => list[index % list.length]);
}

/**
 * The color (and, for binary datasets, the shape) of each data column, named by the column. A
 * change writes the list out for every column, so the other columns keep how they look.
 * @param {{ columns: string[], palette: string[], onPaletteChange: (palette: string[]) => void,
 *   shapes?: string[], onShapesChange?: (shapes: string[]) => void }} props
 */
export function DatasetColumnStyles({ columns, palette, onPaletteChange, shapes, onShapesChange }) {
  const { t } = useLanguage();
  const colors = perColumn(palette, columns.length, "#1f77b4");
  const columnShapes = shapes ? perColumn(shapes, columns.length, "square") : null;
  const shapeOptions = translateOptions(binaryShapeOptions, t);
  return (
    <div className={`dataset-column-styles${columnShapes ? " has-shapes" : ""}`}>
      {columns.map((column, index) => (
        <div className="dataset-column-style" key={index}>
          <DatasetSwatch
            label={column}
            value={colors[index]}
            onChange={(color) => onPaletteChange(colors.map((value, itemIndex) => itemIndex === index ? color : value))}
          />
          <span className="dataset-column-name" title={column}>{column}</span>
          {columnShapes && (
            <Select
              aria-label={column}
              value={columnShapes[index]}
              options={shapeOptions}
              popupMatchSelectWidth={false}
              onChange={(shape) => onShapesChange(columnShapes.map((value, itemIndex) => itemIndex === index ? shape : value))}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function DatasetPaletteEditor({ values, onChange }) {
  const { t } = useLanguage();
  const palette = Array.isArray(values) && values.length ? values : ["#1f77b4"];
  const updateAt = (index, color) => onChange(palette.map((value, itemIndex) => itemIndex === index ? color : value));
  const move = (index, offset) => {
    const target = index + offset;
    if (target < 0 || target >= palette.length) return;
    const next = [...palette];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <div className="dataset-list-editor">
      {palette.map((color, index) => (
        // Keyed by position only: a key holding the color remounted the picker on every pick,
        // which closed its popup after one click.
        <div className="dataset-list-row" key={index}>
          <FloatingStyleColorPicker value={color} onChange={(next) => updateAt(index, colorToHex(next, color))} />
          <Button size="small" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("Move color {number} up", { number: index + 1 })}>↑</Button>
          <Button size="small" disabled={index === palette.length - 1} onClick={() => move(index, 1)} aria-label={t("Move color {number} down", { number: index + 1 })}>↓</Button>
          <Button size="small" danger disabled={palette.length === 1} onClick={() => onChange(palette.filter((_, itemIndex) => itemIndex !== index))} aria-label={t("Remove color {number}", { number: index + 1 })}>−</Button>
        </div>
      ))}
      <Button size="small" icon={<Plus size={13} />} onClick={() => onChange([...palette, "#356638"])}>{t("Add color")}</Button>
    </div>
  );
}

export function DatasetShapeEditor({ values, onChange }) {
  const { t } = useLanguage();
  const shapes = Array.isArray(values) && values.length ? values : ["square"];
  const updateAt = (index, shape) => onChange(shapes.map((value, itemIndex) => itemIndex === index ? shape : value));
  const move = (index, offset) => {
    const target = index + offset;
    if (target < 0 || target >= shapes.length) return;
    const next = [...shapes];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <div className="dataset-list-editor">
      {shapes.map((shape, index) => (
        <div className="dataset-list-row dataset-shape-row" key={`${index}-${shape}`}>
          <Select value={shape} options={translateOptions(binaryShapeOptions, t)} onChange={(next) => updateAt(index, next)} />
          <Button size="small" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("Move shape {number} up", { number: index + 1 })}>↑</Button>
          <Button size="small" disabled={index === shapes.length - 1} onClick={() => move(index, 1)} aria-label={t("Move shape {number} down", { number: index + 1 })}>↓</Button>
          <Button size="small" danger disabled={shapes.length === 1} onClick={() => onChange(shapes.filter((_, itemIndex) => itemIndex !== index))} aria-label={t("Remove shape {number}", { number: index + 1 })}>−</Button>
        </div>
      ))}
      <Button size="small" icon={<Plus size={13} />} onClick={() => onChange([...shapes, "square"])}>{t("Add shape")}</Button>
    </div>
  );
}
