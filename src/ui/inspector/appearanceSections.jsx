import {
  Button,
  Checkbox,
  Form,
  InputNumber,
  Select,
  Slider,
  Space,
  Tooltip
} from "antd";
import {
  AppearanceControlRow,
  CheckboxRow,
  CompactRow,
  DegreeInput,
  FieldPair,
  PtInput,
  PxInput,
  ScaleInput,
  SwatchPicker,
  SymbolRuleControls,
  SymbolStyleStrip
} from "./controls.jsx";
import {
  defaultSettings,
  fontOptions,
  labelSourceOptions,
  nodeLabelStyleOptions,
  symbolPresetsForRange,
  symbolRulesForRange,
  tipLabelSamplingInfo,
  tipLabelSamplingThreshold
} from "../../model/settings.js";
import { radialVariantOf, radialVariants } from "../../layout/radial.js";
import { nodeLabelSourceHasRange } from "../../model/tree.js";
import { clampNumber, coerceNumber } from "../../utils/numbers.js";
import { msg, translateOptions, useLanguage } from "../../i18n.jsx";

const collapsedStyleOptions = [
  { value: "normal", label: msg("Normal") },
  { value: "isosceles", label: msg("Isosceles") }
];

export function LayoutControls({ settings, update }) {
  const { t } = useLanguage();
  const updateUniformScale = (scale) => update({ layoutScaleX: scale, layoutScaleY: scale });
  const slanted = settings.layout === "rectangular" && settings.rectangularLayoutStyle === "slanted";
  const branchLengths = (
    <Checkbox disabled={slanted} checked={!slanted && settings.useBranchLengths} onChange={(event) => update({ useBranchLengths: event.target.checked })}>
      {t("Use branch lengths")}
    </Checkbox>
  );

  return (
    <Form layout="vertical" className="appearance-form">
      {settings.layout === "radial" && (
        <>
          <FieldPair items={[
            { label: t("Scaling factor"), children: <ScaleInput value={settings.layoutScaleX} onChange={updateUniformScale} /> },
            {
              label: t("Variants"),
              children: (
                // onSelect, not onChange: choosing the shown variant again undoes a changed rotation.
                <Select
                  value={radialVariantOf(settings)}
                  options={[
                    { value: "normal", label: t("Normal") },
                    { value: "semicircle", label: t("Semicircle") },
                    { value: "threeQuarter", label: t("3/4 circle") }
                  ]}
                  onSelect={(variant) => update(radialVariants[variant])}
                />
              )
            }
          ]} />
          <FieldPair items={[
            { label: t("Rotation"), children: <DegreeInput value={settings.radialRotation} min={-360} step={10} onChange={(radialRotation) => update({ radialRotation })} /> },
            { label: t("Arc"), children: <DegreeInput value={settings.radialArc} min={10} max={360} step={10} onChange={(radialArc) => update({ radialArc })} /> }
          ]} />
          <CheckboxRow>
            {branchLengths}
            <Checkbox checked={settings.radialClockwise} onChange={(event) => update({ radialClockwise: event.target.checked })}>
              {t("Clockwise")}
            </Checkbox>
          </CheckboxRow>
        </>
      )}
      {settings.layout === "rectangular" && (
        <>
          <AppearanceControlRow label={t("Scaling factor")}>
            <Space.Compact block>
              <span className="compact-prefix">H</span>
              <ScaleInput value={settings.layoutScaleX} onChange={(layoutScaleX) => update({ layoutScaleX })} />
              <span className="compact-prefix">V</span>
              <ScaleInput value={settings.layoutScaleY} onChange={(layoutScaleY) => update({ layoutScaleY })} />
            </Space.Compact>
          </AppearanceControlRow>
          <FieldPair items={[
            { label: t("Rotation"), children: <DegreeInput value={settings.rectangularRotation} step={45} onChange={(rectangularRotation) => update({ rectangularRotation })} /> },
            {
              label: t("Variants"),
              children: (
                <Select
                  value={settings.rectangularLayoutStyle}
                  options={[
                    { value: "normal", label: t("Normal") },
                    { value: "slanted", label: t("Slanted") },
                    { value: "rounded", label: t("Rounded") }
                  ]}
                  onChange={(rectangularLayoutStyle) => update({ rectangularLayoutStyle })}
                />
              )
            }
          ]} />
          <CheckboxRow>
            {branchLengths}
            <Checkbox checked={settings.invertTree} onChange={(event) => update({ invertTree: event.target.checked })}>
              {t("Invert tree")}
            </Checkbox>
          </CheckboxRow>
          <Tooltip title={t("The short line before the root. Only rooted trees have one.")}>
            <Checkbox checked={settings.showRootBranch !== false} onChange={(event) => update({ showRootBranch: event.target.checked })}>
              {t("Root branch")}
            </Checkbox>
          </Tooltip>
        </>
      )}
      {settings.layout === "unrooted" && (
        <>
          <FieldPair items={[
            { label: t("Scaling factor"), children: <ScaleInput value={settings.layoutScaleX} onChange={updateUniformScale} /> },
            { label: t("Rotation"), children: <DegreeInput value={settings.unrootedRotation} step={10} onChange={(unrootedRotation) => update({ unrootedRotation })} /> }
          ]} />
          <CheckboxRow>{branchLengths}</CheckboxRow>
        </>
      )}
      <AppearanceControlRow label={t("Collapsed style")}>
        <Select value={settings.collapsedStyle} options={translateOptions(collapsedStyleOptions, t)} onChange={(collapsedStyle) => update({ collapsedStyle })} />
      </AppearanceControlRow>
    </Form>
  );
}

// Only every n-th tip label is drawn on big trees unless sampling is turned off. The numbers
// beside the checkbox say how many labels are drawn out of how many tips.
function SampleLabelsRow({ settings, tipCount, update }) {
  const { t } = useLanguage();
  const applies = Number.isFinite(tipCount) && tipCount > tipLabelSamplingThreshold;
  const sampling = applies ? tipLabelSamplingInfo(tipCount, settings.layout) : null;
  const shown = sampling && settings.sampleTipLabels !== false ? sampling.visibleCount : tipCount;
  return (
    <Tooltip title={t("Trees with more than 1,000 leaves show only some leaf labels, to keep drawing fast. Turn off to show every label.")}>
      <div className="sample-labels-row">
        <Checkbox
          checked={settings.sampleTipLabels !== false}
          disabled={!applies || !settings.showLabels}
          onChange={(event) => update({ sampleTipLabels: event.target.checked })}
        >
          {t("Sample labels")}
        </Checkbox>
        {applies && <span className="sample-labels-count">{shown.toLocaleString()} / {tipCount.toLocaleString()}</span>}
      </div>
    </Tooltip>
  );
}

export function TipLabelControls({ settings, tipCount, update, updateColor }) {
  const { t } = useLanguage();
  return (
    <Form layout="vertical" className="appearance-form">
      <CompactRow label={t("Font")}>
        <Space.Compact block>
          <Select value={settings.labelFont} options={fontOptions} onChange={(labelFont) => update({ labelFont })} />
          <PtInput value={settings.labelSize} onChange={(labelSize) => update({ labelSize })} />
        </Space.Compact>
        <SwatchPicker label={t("Color")} value={settings.labelColor} onChange={updateColor("labelColor")} />
      </CompactRow>
      <AppearanceControlRow label={t("Shift")}>
        <PxInput value={settings.labelShift} onChange={(labelShift) => update({ labelShift })} />
      </AppearanceControlRow>
      <Checkbox checked={settings.alignTips} onChange={(event) => update({ alignTips: event.target.checked })}>
        {t("Align leaves")}
      </Checkbox>
      {/* The dashed line drawn from each tip to its aligned label. */}
      <CompactRow label={t("Guide line")} disabled={!settings.alignTips}>
        <SwatchPicker label={t("Guide line color")} value={settings.guideColor} disabled={!settings.alignTips} onChange={updateColor("guideColor")} />
        <PxInput value={settings.guideWidth} min={0.5} step={0.5} onChange={(guideWidth) => update({ guideWidth })} />
      </CompactRow>
      <SampleLabelsRow settings={settings} tipCount={tipCount} update={update} />
    </Form>
  );
}

export function BranchControls({ settings, update, updateColor }) {
  const { t } = useLanguage();
  return (
    <Form layout="vertical" className="appearance-form">
      <CompactRow label={t("Line")}>
        <SwatchPicker label={t("Branch color")} value={settings.branchColor} onChange={updateColor("branchColor")} />
        <PxInput value={settings.branchWidth} min={0.5} step={0.5} onChange={(branchWidth) => update({ branchWidth })} />
      </CompactRow>
      <AppearanceControlRow label={t("Leaf sorting")}>
        <Select
          value={settings.leafSorting}
          options={[
            { value: "sorted", label: t("Sorted") },
            { value: "reverse-sorted", label: t("Reverse sorted") },
            { value: "not-sorted", label: t("Not sorted") }
          ]}
          onChange={(leafSorting) => update({ leafSorting })}
        />
      </AppearanceControlRow>
    </Form>
  );
}

// Sources whose labels are numbers, so a number of decimal places can be chosen.
const decimalLabelSources = new Set(["bootstrap", "sh-alrt", "branch-length", "node-age", "age-interval"]);

export function NodeLabelControls({ settings, update, updateColor, nodeLabelRange, nodeLabelRanges, timeTree }) {
  const { t } = useLanguage();
  const symbolRules = settings.symbolRules?.length ? settings.symbolRules : defaultSettings.symbolRules;
  const symbolPresets = symbolPresetsForRange(nodeLabelRange);
  const selectedPreset = symbolPresets.find((preset) =>
    preset.rules.length === symbolRules.length && preset.rules.every((presetRule, index) =>
      Object.entries(presetRule).every(([key, value]) =>
        key.endsWith("Color")
          ? String(symbolRules[index][key]).toLowerCase() === value.toLowerCase()
          : symbolRules[index][key] === value
      )
    )
  );
  const applySymbolPreset = (presetValue) => {
    const preset = symbolPresets.find((item) => item.value === presetValue);
    if (!preset) return;
    update({ symbolRules: preset.rules.map((rule) => ({ ...rule, id: crypto.randomUUID() })) });
  };
  const possibleValues = nodeLabelRange?.values?.length ? nodeLabelRange.values : [nodeLabelRange?.min ?? 0, nodeLabelRange?.max ?? 100];
  const possibleMin = nodeLabelRange?.min ?? 0;
  const possibleMax = nodeLabelRange?.max ?? 100;
  const clampRuleValue = (value, fallback) => Math.max(possibleMin, Math.min(possibleMax, coerceNumber(value, fallback)));
  const showDisplayRange = nodeLabelSourceHasRange(settings.nodeLabelSource) && settings.nodeLabelStyle !== "different-symbols";
  // SH-aLRT is offered only for trees with IQ-TREE style "SH-aLRT/UFBoot" labels.
  const hasShAlrt = Boolean(nodeLabelRanges?.["sh-alrt"]?.values?.length);
  // Node ages only for time trees; age intervals only when the tree has them.
  const offered = {
    "sh-alrt": hasShAlrt,
    "node-age": Boolean(timeTree?.active),
    "age-interval": Boolean(timeTree?.active && timeTree.intervalKey)
  };
  const sourceOptions = labelSourceOptions.filter((option) => offered[option.value] !== false || settings.nodeLabelSource === option.value);
  const updateNodeLabelSource = (nodeLabelSource) => {
    const range = nodeLabelRanges?.[nodeLabelSource] || { min: defaultSettings.nodeLabelMin, max: defaultSettings.nodeLabelMax };
    update({
      nodeLabelSource,
      ...(!nodeLabelSourceHasRange(nodeLabelSource) ? {} : {
        nodeLabelMin: range.min,
        nodeLabelMax: range.max,
        symbolRules: symbolRulesForRange(range, symbolRules)
      })
    });
  };
  const usesIntegerStep = possibleValues.every((item) => Number.isInteger(item));
  const valueAfter = (value) => possibleValues.find((item) => item > value) ?? possibleMax;
  const valueBefore = (value) => {
    const smaller = possibleValues.filter((item) => item < value);
    return smaller.length ? smaller[smaller.length - 1] : possibleMin;
  };
  const updateSymbolRule = (index, patch) => {
    update({
      symbolRules: symbolRules.map((rule, ruleIndex) => (ruleIndex === index ? { ...rule, ...patch } : rule))
    });
  };
  const removeSymbolRule = (index) => {
    update({ symbolRules: symbolRules.filter((_, ruleIndex) => ruleIndex !== index) });
  };
  const addSymbolRule = () => {
    const rules = symbolRules.map((rule) => ({ ...rule }));
    const lastIndex = Math.max(rules.length - 1, 0);
    const lastRule = rules[lastIndex] || defaultSettings.symbolRules[0];
    const lastMin = clampRuleValue(lastRule.min, possibleMin);
    const lastMax = clampRuleValue(lastRule.max, possibleMin);
    const lastUsesPossibleMax = lastMax >= possibleMax;
    const adjustedLastMax = lastUsesPossibleMax
      ? Math.max(lastMin, usesIntegerStep ? possibleMax - 1 : valueBefore(possibleMax))
      : lastMax;
    if (lastUsesPossibleMax) rules[lastIndex] = { ...lastRule, min: lastMin, max: adjustedLastMax };
    rules.push({
      ...lastRule,
      id: crypto.randomUUID(),
      min: lastUsesPossibleMax ? possibleMax : clampRuleValue(usesIntegerStep ? lastMax + 1 : valueAfter(lastMax), possibleMax),
      max: possibleMax,
      shape: "circle"
    });
    update({ symbolRules: rules });
  };
  return (
    <Form layout="vertical" className="appearance-form">
      <FieldPair items={[
        { label: t("Source"), children: <Select value={settings.nodeLabelSource} options={translateOptions(sourceOptions, t)} popupMatchSelectWidth={false} onChange={updateNodeLabelSource} /> },
        { label: t("Style"), children: <Select value={settings.nodeLabelStyle} options={translateOptions(nodeLabelStyleOptions, t)} popupMatchSelectWidth={false} onChange={(nodeLabelStyle) => update({ nodeLabelStyle })} /> }
      ]} />
      {(settings.nodeLabelSource === "bootstrap" || settings.nodeLabelSource === "sh-alrt") && settings.nodeLabelStyle === "different-symbols" && (
        <AppearanceControlRow label={t("Preset")}>
          <Select
            value={selectedPreset?.value}
            placeholder={t("Custom")}
            options={symbolPresets.map(({ value, label }) => ({ value, label }))}
            onChange={applySymbolPreset}
          />
        </AppearanceControlRow>
      )}
      {showDisplayRange && (
        <AppearanceControlRow label={t("Display range")}>
          <Space.Compact block>
            <InputNumber min={possibleMin} max={possibleMax} value={settings.nodeLabelMin} onChange={(nodeLabelMin) => update({ nodeLabelMin: clampRuleValue(nodeLabelMin, settings.nodeLabelMin) })} />
            <InputNumber min={possibleMin} max={possibleMax} value={settings.nodeLabelMax} onChange={(nodeLabelMax) => update({ nodeLabelMax: clampRuleValue(nodeLabelMax, settings.nodeLabelMax) })} />
          </Space.Compact>
        </AppearanceControlRow>
      )}
      {settings.nodeLabelStyle === "text" && (
        <CompactRow label={t("Text")}>
          <SwatchPicker label={t("Color")} value={settings.nodeLabelColor} onChange={updateColor("nodeLabelColor")} />
          <Tooltip title={t("Size")}>
            <InputNumber aria-label={t("Size")} min={1} step={1} changeOnWheel value={settings.nodeLabelSize} onChange={(nodeLabelSize) => update({ nodeLabelSize: coerceNumber(nodeLabelSize, settings.nodeLabelSize) })} />
          </Tooltip>
        </CompactRow>
      )}
      {settings.nodeLabelStyle === "text" && decimalLabelSources.has(settings.nodeLabelSource) && (
        <AppearanceControlRow label={t("Decimal places")}>
          <InputNumber
            min={0}
            max={12}
            step={1}
            precision={0}
            changeOnWheel
            placeholder={t("Auto")}
            value={settings.nodeLabelDecimals ?? null}
            onChange={(value) => update({ nodeLabelDecimals: Number.isInteger(value) ? value : null })}
          />
        </AppearanceControlRow>
      )}
      {settings.nodeLabelStyle === "symbol" && (
        <SymbolRuleControls rule={settings} update={update} mode="single" />
      )}
      {settings.nodeLabelStyle === "different-symbols" && (
        <>
          {symbolRules.map((rule, index) => (
            <SymbolRuleControls
              key={rule.id || index}
              rule={rule}
              update={(patch) => updateSymbolRule(index, patch)}
              onRemove={index > 0 ? () => removeSymbolRule(index) : null}
              title={t("Rule {number}", { number: index + 1 })}
              range={{ min: possibleMin, max: possibleMax }}
            />
          ))}
          <Button size="small" type="dashed" onClick={addSymbolRule}>
            {t("Add rule")}
          </Button>
        </>
      )}
      <AppearanceControlRow label={t("Position on branch")}>
        <div className="branch-label-position-control">
          <Slider
            min={0}
            max={100}
            step={1}
            value={clampNumber(settings.nodeLabelPosition, 0, 100, defaultSettings.nodeLabelPosition)}
            onChange={(nodeLabelPosition) => update({ nodeLabelPosition })}
            tooltip={{ formatter: (value) => `${value}%` }}
            aria-label={t("Position on branch")}
          />
          <span>{clampNumber(settings.nodeLabelPosition, 0, 100, defaultSettings.nodeLabelPosition)}%</span>
        </div>
      </AppearanceControlRow>
      {/* Moves labels across the branch; positive is up (towards the top of the text). */}
      <AppearanceControlRow label={t("Vertical offset")}>
        <div className="branch-label-position-control">
          <Slider
            min={-40}
            max={40}
            step={1}
            value={clampNumber(settings.nodeLabelOffset, -40, 40, defaultSettings.nodeLabelOffset)}
            onChange={(nodeLabelOffset) => update({ nodeLabelOffset })}
            tooltip={{ formatter: (value) => `${value}px` }}
            aria-label={t("Vertical offset")}
          />
          <span>{clampNumber(settings.nodeLabelOffset, -40, 40, defaultSettings.nodeLabelOffset)}px</span>
        </div>
      </AppearanceControlRow>
    </Form>
  );
}

export function NodeSymbolControls({ settings, update }) {
  const { t } = useLanguage();
  return (
    <Form layout="vertical" className="appearance-form">
      <Checkbox checked={settings.showLeafSymbol} onChange={(event) => update({ showLeafSymbol: event.target.checked })}>
        {t("Show Leaf symbol")}
      </Checkbox>
      {settings.showLeafSymbol && (
        <SymbolStyleStrip
          values={{
            shape: settings.leafSymbolShape,
            fillColor: settings.leafSymbolFillColor,
            borderColor: settings.leafSymbolBorderColor,
            borderWidth: settings.leafSymbolBorderWidth,
            size: settings.leafSymbolSize
          }}
          onChange={(patch) => update({
            ...(patch.shape !== undefined ? { leafSymbolShape: patch.shape } : {}),
            ...(patch.fillColor !== undefined ? { leafSymbolFillColor: patch.fillColor } : {}),
            ...(patch.borderColor !== undefined ? { leafSymbolBorderColor: patch.borderColor } : {}),
            ...(patch.borderWidth !== undefined ? { leafSymbolBorderWidth: patch.borderWidth } : {}),
            ...(patch.size !== undefined ? { leafSymbolSize: patch.size } : {})
          })}
        />
      )}
      <Checkbox checked={settings.showInternalSymbol} onChange={(event) => update({ showInternalSymbol: event.target.checked })}>
        {t("Show Internal symbol")}
      </Checkbox>
      {settings.showInternalSymbol && (
        <SymbolStyleStrip
          values={{
            shape: settings.internalSymbolShape,
            fillColor: settings.internalSymbolFillColor,
            borderColor: settings.internalSymbolBorderColor,
            borderWidth: settings.internalSymbolBorderWidth,
            size: settings.internalSymbolSize
          }}
          onChange={(patch) => update({
            ...(patch.shape !== undefined ? { internalSymbolShape: patch.shape } : {}),
            ...(patch.fillColor !== undefined ? { internalSymbolFillColor: patch.fillColor } : {}),
            ...(patch.borderColor !== undefined ? { internalSymbolBorderColor: patch.borderColor } : {}),
            ...(patch.borderWidth !== undefined ? { internalSymbolBorderWidth: patch.borderWidth } : {}),
            ...(patch.size !== undefined ? { internalSymbolSize: patch.size } : {})
          })}
        />
      )}
    </Form>
  );
}
