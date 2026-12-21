import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Checkbox, InputNumber, Select, Tooltip } from "antd";
import { ArrowDown, ArrowUp, CaseSensitive, GripHorizontal, Plus, Trash2, X } from "lucide-react";
import { ColorPicker } from "../../ui/ColorPicker.jsx";
import { useAppContext } from "../AppContext.js";
import { collectLeaves } from "../../model/tree.js";
import { symbolShapeOptions } from "../../model/settings.js";
import { colorToHex } from "../../utils/color.js";
import { labelRuleHasStyle, labelRuleMatchCount } from "../../datasets/labelRules.js";
import { msg, translateOptions } from "../../i18n.jsx";

const operatorOptions = [
  { value: "CONTAINS", label: msg("contains") },
  { value: "NOT_CONTAINS", label: msg("does not contain") },
  { value: "STARTS_WITH", label: msg("starts with") },
  { value: "ENDS_WITH", label: msg("ends with") },
  { value: "EQUALS", label: msg("is") },
  { value: "REGEX", label: msg("matches regex") }
];

const fontStyleOptions = [
  { value: "Normal", label: msg("Regular") },
  { value: "Bold", label: msg("Bold") },
  { value: "Italic", label: msg("Italic") },
  { value: "Bold-Italic", label: msg("Bold italic") }
];

// Colors a property starts with when it is switched on.
const startColors = {
  fontColor: "#d62728",
  backgroundColor: "#fff5d6",
  nodeFill: "#d62728",
  nodeBorderColor: "#000000"
};

// A color that is either left as it is (unchecked) or set to the picked color.
// onSwitchOn: more fields to set when the color is switched on.
function OptionalColor({ field, label, outline = false, onSwitchOn, rule, t, update }) {
  const value = rule[field];
  const isSet = value !== undefined;
  return (
    <span className={`style-rule-color ${isSet ? "set" : ""}`}>
      <Checkbox
        checked={isSet}
        onChange={(event) => update(event.target.checked
          ? { [field]: startColors[field], ...(onSwitchOn ? onSwitchOn() : {}) }
          : { [field]: undefined })}
      >
        {label}
      </Checkbox>
      <Tooltip title={t(label)}>
        <span className="swatch-picker">
          <ColorPicker
            size="small"
            outline={outline}
            disabled={!isSet}
            value={value ?? startColors[field]}
            onChange={(next) => update({ [field]: colorToHex(next) })}
          />
        </span>
      </Tooltip>
    </span>
  );
}

function RuleCard({ index, isFirst, isLast, leaves, rule, t, ruleActions }) {
  const { moveStyleRule, removeStyleRule, updateStyleRule } = ruleActions;
  const update = (patch) => updateStyleRule(rule.key, patch);
  const { count, error } = useMemo(() => labelRuleMatchCount(rule, leaves), [leaves, rule]);
  const unchanged = { value: "", label: t("Unchanged") };
  let matchText = "";
  if (error) matchText = t("Invalid regular expression");
  else if (!rule.text) matchText = t("Type the text to match");
  else matchText = t("{count} matching leaves", { count: count.toLocaleString() });
  return (
    <section className="style-rule" aria-label={t("Rule {number}", { number: index + 1 })}>
      <div className="style-rule-match">
        <span className="style-rule-when">{t("Leaf name")}</span>
        <Select
          className="style-rule-operator"
          size="small"
          value={rule.operator}
          options={translateOptions(operatorOptions, t)}
          popupMatchSelectWidth={false}
          onChange={(operator) => update({ operator })}
        />
        <input
          className="style-rule-text"
          value={rule.text}
          placeholder={rule.operator === "REGEX" ? t("Regular expression") : t("Text")}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => update({ text: event.target.value })}
        />
        <Tooltip title={rule.ignoreCase ? t("Upper and lower case are treated alike") : t("Upper and lower case must match")}>
          <button
            type="button"
            className={`style-rule-icon-button ${rule.ignoreCase ? "" : "active"}`}
            aria-label={t("Match case")}
            aria-pressed={!rule.ignoreCase}
            onClick={() => update({ ignoreCase: !rule.ignoreCase })}
          >
            <CaseSensitive size={16} />
          </button>
        </Tooltip>
      </div>
      <div className="style-rule-status">
        <span className={error ? "error" : ""}>{matchText}</span>
        <span className="style-rule-order">
          <Tooltip title={t("Move up")}>
            <button type="button" className="style-rule-icon-button" aria-label={t("Move up")} disabled={isFirst} onClick={() => moveStyleRule(rule.key, -1)}>
              <ArrowUp size={14} />
            </button>
          </Tooltip>
          <Tooltip title={t("Move down")}>
            <button type="button" className="style-rule-icon-button" aria-label={t("Move down")} disabled={isLast} onClick={() => moveStyleRule(rule.key, 1)}>
              <ArrowDown size={14} />
            </button>
          </Tooltip>
          <Tooltip title={t("Delete rule")}>
            <button type="button" className="style-rule-icon-button danger" aria-label={t("Delete rule")} onClick={() => removeStyleRule(rule.key)}>
              <Trash2 size={14} />
            </button>
          </Tooltip>
        </span>
      </div>

      <div className="style-rule-group">
        <span className="style-rule-group-name">{t("Label")}</span>
        <div className="style-rule-fields">
          <OptionalColor field="fontColor" label={t("Text")} rule={rule} t={t} update={update} />
          <Select
            className="style-rule-select"
            size="small"
            aria-label={t("Font style")}
            value={rule.fontStyle ?? ""}
            options={[unchanged, ...translateOptions(fontStyleOptions, t)]}
            popupMatchSelectWidth={false}
            onChange={(fontStyle) => update({ fontStyle: fontStyle || undefined })}
          />
          <Tooltip title={t("Font size (empty: unchanged)")}>
            <InputNumber
              className="style-rule-number"
              size="small"
              aria-label={t("Font size")}
              min={1}
              step={1}
              placeholder={t("Size")}
              value={rule.fontSize ?? null}
              onChange={(fontSize) => update({ fontSize: Number.isFinite(fontSize) && fontSize > 0 ? fontSize : undefined })}
            />
          </Tooltip>
          <OptionalColor field="backgroundColor" label={t("Background")} rule={rule} t={t} update={update} />
        </div>
      </div>

      <div className="style-rule-group">
        <span className="style-rule-group-name">{t("Symbol")}</span>
        {/* Shape and size on the first row, colors and border width on the second. */}
        <div className="style-rule-field-rows">
          <div className="style-rule-fields">
            <Select
              className="style-rule-select"
              size="small"
              aria-label={t("Shape")}
              value={rule.nodeShape ?? ""}
              options={[unchanged, ...translateOptions(symbolShapeOptions, t)]}
              popupMatchSelectWidth={false}
              onChange={(nodeShape) => update({ nodeShape: nodeShape || undefined })}
            />
            <Tooltip title={t("Symbol size (empty: unchanged)")}>
              <InputNumber
                className="style-rule-number"
                size="small"
                aria-label={t("Symbol size")}
                min={0.5}
                step={0.5}
                placeholder={t("Size")}
                value={rule.nodeSize ?? null}
                onChange={(nodeSize) => update({ nodeSize: Number.isFinite(nodeSize) && nodeSize > 0 ? nodeSize : undefined })}
              />
            </Tooltip>
          </div>
          <div className="style-rule-fields">
            <OptionalColor field="nodeFill" label={t("Fill")} rule={rule} t={t} update={update} />
            <OptionalColor
              field="nodeBorderColor"
              label={t("Border")}
              outline
              rule={rule}
              t={t}
              update={update}
              // The leaf symbol border is often 0 wide, which would hide the new border color.
              onSwitchOn={() => (rule.nodeBorderWidth === undefined ? { nodeBorderWidth: 1 } : {})}
            />
            <Tooltip title={t("Border width (empty: unchanged)")}>
              <InputNumber
                className="style-rule-number"
                size="small"
                aria-label={t("Border width")}
                min={0}
                step={0.5}
                placeholder={t("Width")}
                value={rule.nodeBorderWidth ?? null}
                formatter={(input) => (input === undefined || input === null || input === "" ? "" : `${input}px`)}
                parser={(input) => input?.replace("px", "") ?? ""}
                onChange={(nodeBorderWidth) => update({ nodeBorderWidth: Number.isFinite(nodeBorderWidth) && nodeBorderWidth >= 0 ? nodeBorderWidth : undefined })}
              />
            </Tooltip>
          </div>
        </div>
      </div>
      {rule.text && !labelRuleHasStyle(rule) && <p className="style-rule-hint">{t("Pick at least one style for this rule.")}</p>}
    </section>
  );
}

// The Style rules window: style every tip whose name matches a rule. Floats over the canvas, so
// the tree shows the rules while they are edited; can be moved by its title bar.
export function StyleRulesWindow() {
  const {
    addStyleRule, applyStyleRules, closeStyleRules, moveStyleRule, removeStyleRule, styleRules,
    styleRulesOpen, t, tree, updateStyleRule
  } = useAppContext();
  const [position, setPosition] = useState(null);
  const windowRef = useRef(null);
  const leaves = useMemo(() => (tree ? collectLeaves(tree) : []), [tree]);

  // Each time the window opens it starts in the middle of the app window (before it is painted),
  // and keeps the place it is dragged to until it is closed.
  useLayoutEffect(() => {
    if (!styleRulesOpen) {
      setPosition(null);
      return;
    }
    const element = windowRef.current;
    if (!element) return;
    const left = Math.max(16, (window.innerWidth - element.offsetWidth) / 2);
    const top = Math.max(16, (window.innerHeight - element.offsetHeight) / 2);
    setPosition({ left, top });
  }, [styleRulesOpen]);

  if (!styleRulesOpen) return null;

  function startDrag(event) {
    if (event.button !== 0 || event.target.closest("button")) return;
    const box = windowRef.current?.getBoundingClientRect();
    if (!box) return;
    const offsetX = event.clientX - box.left;
    const offsetY = event.clientY - box.top;
    const move = (moveEvent) => {
      const left = Math.min(Math.max(0, moveEvent.clientX - offsetX), window.innerWidth - 120);
      const top = Math.min(Math.max(0, moveEvent.clientY - offsetY), window.innerHeight - 48);
      setPosition({ left, top });
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    event.preventDefault();
  }

  const ruleActions = { moveStyleRule, removeStyleRule, updateStyleRule };
  return (
    <div
      ref={windowRef}
      className="style-rules-window"
      role="dialog"
      aria-label={t("Style Editor")}
      style={position ? { left: position.left, top: position.top, right: "auto" } : undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeStyleRules();
      }}
    >
      <header className="style-rules-header" onPointerDown={startDrag}>
        <GripHorizontal size={15} className="style-rules-grip" aria-hidden="true" />
        <strong>{t("Style Editor")}</strong>
        <button type="button" className="style-rule-icon-button" aria-label={t("Close")} title={t("Close")} onClick={closeStyleRules}>
          <X size={15} />
        </button>
      </header>
      <p className="style-rules-help">
        {t("Rules match the original leaf names and update when the tree changes. Lower rules win over higher ones; styles set on a single leaf win over rules.")}
      </p>
      <div className="style-rules-list">
        {styleRules.map((rule, index) => (
          <RuleCard
            key={rule.key}
            index={index}
            isFirst={index === 0}
            isLast={index === styleRules.length - 1}
            leaves={leaves}
            rule={rule}
            t={t}
            ruleActions={ruleActions}
          />
        ))}
        {!styleRules.length && <p className="style-rules-empty">{t("No rules yet.")}</p>}
      </div>
      <footer className="style-rules-footer">
        <button type="button" className="replace-action" onClick={addStyleRule}>
          <Plus size={14} />
          <span>{t("Add rule")}</span>
        </button>
        <span className="style-rules-footer-spacer" />
        <button type="button" className="replace-action" onClick={closeStyleRules}>{t("Cancel")}</button>
        <button type="button" className="replace-action primary" onClick={applyStyleRules}>{t("Apply")}</button>
      </footer>
    </div>
  );
}
