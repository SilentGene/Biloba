import {
  Button,
  Checkbox,
  InputNumber,
  Select,
  Space,
  Tooltip
} from "antd";
import { RotateCcw, X } from "lucide-react";
import { ColorPicker } from "../ColorPicker.jsx";
import { coerceNumber } from "../../utils/numbers.js";
import { colorToHex } from "../../utils/color.js";
import { symbolShapeOptions } from "../../model/settings.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

export function AppearanceSectionTitle({ label, iconSrc, checked, onChange }) {
  const hasToggle = checked !== undefined && onChange;
  return (
    <span className="appearance-section-title">
      {iconSrc && <img className="appearance-section-icon" src={iconSrc} alt="" aria-hidden="true" />}
      <span>{label}</span>
      {hasToggle && (
        <Checkbox
          checked={checked}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onChange(event.target.checked)}
        />
      )}
    </span>
  );
}

export function AppearanceSectionReset({ label, onReset }) {
  const { t } = useLanguage();
  return (
    <Button
      size="small"
      type="text"
      className="appearance-reset-button"
      aria-label={t("Reset {name}", { name: label })}
      title={t("Reset {name}", { name: label })}
      onClick={(event) => {
        event.stopPropagation();
        onReset();
      }}
    >
      <RotateCcw size={13} />
    </Button>
  );
}

export function AppearanceControlRow({ label, children }) {
  return (
    <div className="appearance-control-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

// One label with several controls side by side (for example color + width).
export function CompactRow({ label, children, disabled = false }) {
  return (
    <div className={`appearance-control-row compact-row${disabled ? " is-disabled" : ""}`}>
      <span>{label}</span>
      <div className="compact-row-controls">{children}</div>
    </div>
  );
}

// Two half-width fields in one row, each with a small caption above it.
export function FieldPair({ items }) {
  return (
    <div className="field-pair">
      {items.map((item) => (
        <div className="field-pair-item" key={item.label}>
          <span>{item.label}</span>
          {item.children}
        </div>
      ))}
    </div>
  );
}

// Several checkboxes on one line.
export function CheckboxRow({ children }) {
  return <div className="checkbox-row">{children}</div>;
}

// A color swatch without the hex text, named by its tooltip.
// `outline` draws it as a hollow square (for border colors).
export function SwatchPicker({ label, value, onChange, disabled = false, outline = false }) {
  return (
    <Tooltip title={label}>
      <span className="swatch-picker" aria-label={label}>
        <ColorPicker value={value} size="small" disabled={disabled} outline={outline} onChange={onChange} />
      </span>
    </Tooltip>
  );
}

// Shape, fill, border color, border width and size in a single row.
export function SymbolStyleStrip({ values, onChange }) {
  const { t } = useLanguage();
  return (
    <div className="symbol-style-strip">
      <Tooltip title={t("Shape")}>
        <Select
          className="symbol-style-shape"
          aria-label={t("Shape")}
          value={values.shape}
          options={translateOptions(symbolShapeOptions, t)}
          popupMatchSelectWidth={false}
          onChange={(shape) => onChange({ shape })}
        />
      </Tooltip>
      <SwatchPicker label={t("Fill")} value={values.fillColor} onChange={(value) => onChange({ fillColor: colorToHex(value) })} />
      <SwatchPicker label={t("Border color")} outline value={values.borderColor} onChange={(value) => onChange({ borderColor: colorToHex(value) })} />
      <Tooltip title={t("Border width")}>
        <InputNumber
          className="symbol-style-number"
          aria-label={t("Border width")}
          min={0}
          step={0.5}
          changeOnWheel
          value={values.borderWidth}
          formatter={(input) => `${input ?? 0}px`}
          parser={(input) => input?.replace("px", "") || "0"}
          onChange={(next) => onChange({ borderWidth: coerceNumber(next, values.borderWidth ?? 0) })}
        />
      </Tooltip>
      <Tooltip title={t("Size")}>
        <InputNumber
          className="symbol-style-number"
          aria-label={t("Size")}
          min={0.5}
          step={0.5}
          changeOnWheel
          value={values.size}
          onChange={(next) => onChange({ size: coerceNumber(next, values.size ?? 4) })}
        />
      </Tooltip>
    </div>
  );
}

export function DegreeInput({ value, min = 0, max = 360, step = 10, onChange }) {
  return (
    <InputNumber
      value={value}
      min={min}
      max={max}
      step={step}
      changeOnWheel
      formatter={(input) => `${input ?? 0}°`}
      parser={(input) => input?.replace("°", "") || "0"}
      onChange={(next) => onChange(coerceNumber(next, value))}
    />
  );
}

export function PxInput({ value, min = undefined, step = 1, onChange }) {
  return (
    <InputNumber
      value={value}
      min={min}
      step={step}
      changeOnWheel
      formatter={(input) => `${input ?? 0}px`}
      parser={(input) => input?.replace("px", "") || "0"}
      onChange={(next) => onChange(coerceNumber(next, value))}
    />
  );
}

export function PtInput({ value, min = 1, step = 1, onChange }) {
  return (
    <InputNumber
      value={value}
      min={min}
      step={step}
      changeOnWheel
      formatter={(input) => `${input ?? min}pt`}
      parser={(input) => input?.replace("pt", "") || String(min)}
      onChange={(next) => onChange(coerceNumber(next, value))}
    />
  );
}

// Finer steps below 1x, where half a step is a big change.
export function ScaleInput({ value, onChange }) {
  return (
    <InputNumber
      value={value}
      min={0.1}
      step={value < 1 ? 0.1 : 0.5}
      changeOnWheel
      formatter={(input) => `${input ?? 1}x`}
      parser={(input) => input?.replace("x", "") || "1"}
      onChange={(next) => onChange(coerceNumber(next, value))}
    />
  );
}

export function PanelColorPicker({ value, onChange }) {
  return <ColorPicker value={value} showText size="small" onChange={onChange} />;
}

export function SymbolRuleControls({ rule, update, mode = "rule", title, onRemove, range }) {
  const { t } = useLanguage();
  const minValue = range?.min ?? 0;
  const maxValue = range?.max ?? 100;
  const clampRangeValue = (value, fallback) => Math.max(minValue, Math.min(maxValue, coerceNumber(value, fallback)));
  return (
    <div className={`symbol-rule${mode === "rule" ? "" : " is-single"}`}>
      {mode === "rule" && (
        <div className="symbol-rule-title">
          <span>{title}</span>
          <InputNumber size="small" aria-label={t("{name} from", { name: title })} min={minValue} max={maxValue} value={rule.min} onChange={(min) => update({ min: clampRangeValue(min, rule.min) })} />
          <span className="symbol-rule-dash">–</span>
          <InputNumber size="small" aria-label={t("{name} to", { name: title })} min={minValue} max={maxValue} value={rule.max} onChange={(max) => update({ max: clampRangeValue(max, rule.max) })} />
          {onRemove ? (
            <button type="button" className="symbol-rule-remove" aria-label={`Remove ${title}`} title={`Remove ${title}`} onClick={onRemove}>
              <X size={13} />
            </button>
          ) : <span className="symbol-rule-remove-placeholder" />}
        </div>
      )}
      <SymbolStyleStrip
        values={{
          shape: rule.shape ?? rule.symbolShape,
          fillColor: rule.fillColor ?? rule.symbolFillColor,
          borderColor: rule.borderColor ?? rule.symbolBorderColor,
          borderWidth: rule.borderWidth ?? rule.symbolBorderWidth,
          size: rule.size ?? rule.symbolSize
        }}
        onChange={(patch) => update(mode === "single"
          ? {
              ...(patch.shape !== undefined ? { symbolShape: patch.shape } : {}),
              ...(patch.fillColor !== undefined ? { symbolFillColor: patch.fillColor } : {}),
              ...(patch.borderColor !== undefined ? { symbolBorderColor: patch.borderColor } : {}),
              ...(patch.borderWidth !== undefined ? { symbolBorderWidth: patch.borderWidth } : {}),
              ...(patch.size !== undefined ? { symbolSize: patch.size } : {})
            }
          : patch
        )}
      />
    </div>
  );
}

export function SymbolStyleControls({ values, onChange }) {
  const { t } = useLanguage();
  return (
    <>
      <SymbolControlRow label={t("Shape")}>
        <Select value={values.shape} options={translateOptions(symbolShapeOptions, t)} onChange={(shape) => onChange({ shape })} />
      </SymbolControlRow>
      <SymbolControlRow label={t("Fill")}>
        <ColorPicker value={values.fillColor} size="small" onChange={(value) => onChange({ fillColor: colorToHex(value) })} />
      </SymbolControlRow>
      <SymbolControlRow label={t("Border")}>
        <Space.Compact block>
          <ColorPicker value={values.borderColor} size="small" outline onChange={(value) => onChange({ borderColor: colorToHex(value) })} />
          <PxInput value={values.borderWidth} min={0} step={0.5} onChange={(borderWidth) => onChange({ borderWidth })} />
        </Space.Compact>
      </SymbolControlRow>
      <SymbolControlRow label={t("Size")}>
        <InputNumber min={0.5} step={0.5} value={values.size} onChange={(value) => onChange({ size: coerceNumber(value, values.size ?? 4) })} />
      </SymbolControlRow>
    </>
  );
}

export function SymbolControlRow({ label, children }) {
  return (
    <label className="symbol-control-row">
      <span>{label}</span>
      {children}
    </label>
  );
}
