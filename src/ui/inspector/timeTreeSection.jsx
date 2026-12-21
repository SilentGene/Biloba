import { Button, Checkbox, Form, Input, InputNumber, Select } from "antd";
import { useState } from "react";
import { AppearanceControlRow, CheckboxRow, CompactRow, FieldPair, PtInput, PxInput, SwatchPicker } from "./controls.jsx";
import { DatasetToggleRow } from "./datasetControls.jsx";
import { timeAxisProblem } from "../../model/timeAxis.js";
import { formatTimeValue, shownAgeRange } from "../../model/timeTree.js";
import { icsChartVersion } from "../../datasets/icsChart.js";
import { icsTimescaleText, icsUnitPattern } from "../../datasets/icsTimescale.js";
import { msg, translateOptions, useLanguage } from "../../i18n.jsx";

const branchLengthsAreTimeOptions = [
  { value: "auto", label: msg("Auto") },
  { value: "yes", label: msg("Yes") },
  { value: "no", label: msg("No") }
];

const timeScaleModeOptions = [
  { value: "factor", label: msg("Factor") },
  { value: "root-age", label: msg("Root age") }
];

const timeDirectionOptions = [
  { value: "age", label: msg("Ages before present") },
  { value: "date", label: msg("Dates") }
];

const axisPositionOptions = [
  { value: "below", label: msg("Below") },
  { value: "above", label: msg("Above") }
];

const gridStyleOptions = [
  { value: "bands", label: msg("Bands") },
  { value: "solid", label: msg("Solid") },
  { value: "dashed", label: msg("Dashed") }
];

const nodeBarStyleOptions = [
  { value: "bar", label: msg("Bar") },
  { value: "error-bar", label: msg("Error bar") }
];

const icsRankOptions = [
  { value: "eon", label: msg("Eon") },
  { value: "era", label: msg("Era") },
  { value: "period", label: msg("Period") },
  { value: "epoch", label: msg("Epoch") },
  { value: "age", label: msg("Age (stage)") }
];

const axisProblemText = {
  unrooted: msg("The axis is not drawn in the unrooted layout."),
  slanted: msg("The axis is not drawn in the slanted layout."),
  "no-branch-lengths": msg("The axis needs branch lengths: turn on Use branch lengths in Layout.")
};

function Subheading({ children }) {
  return <h4 className="inspector-subheading">{children}</h4>;
}

function Note({ children, warning = false }) {
  return <p className={`inspector-note${warning ? " is-warning" : ""}`}>{children}</p>;
}

// Why the tree is (or is not) shown as a time tree.
function detectionText(info, t) {
  if (!info || !(info.height > 0)) return t("This tree has no branch lengths.");
  if (info.reason === "intervals") return t("Recognised as a time tree: its nodes have age intervals ({key}).", { key: info.ageIntervalKey });
  if (info.reason === "ultrametric") return t("Recognised as a time tree: all leaves are equally far from the root.");
  return t("Not recognised as a time tree: the leaves are at different distances from the root.");
}

// Nullable number input: empty means "automatic".
function AutoNumber({ value, onChange, min, max, step = 1, precision }) {
  const { t } = useLanguage();
  return (
    <InputNumber
      value={value ?? null}
      min={min}
      max={max}
      step={step}
      precision={precision}
      placeholder={t("Auto")}
      onChange={(next) => onChange(next === null || next === undefined || next === "" ? null : next)}
    />
  );
}

// Node bars: each node's age interval drawn across the node.
function NodeBarControls({ settings, timeTree, update, updateColor }) {
  const { t } = useLanguage();
  const sources = (timeTree.info?.intervalSources || []).filter((source) => source.age);
  const problem = timeAxisProblem(settings);
  const disabled = !settings.showNodeBars;
  const errorBar = settings.nodeBarStyle === "error-bar";
  if (!sources.length) {
    return (
      <>
        <Subheading>{t("Node bars")}</Subheading>
        <Note>{t("This tree has no node age intervals.")}</Note>
      </>
    );
  }
  const sourceOptions = [
    { value: "", label: t("Auto ({key})", { key: timeTree.info.ageIntervalKey || sources[0].key }) },
    ...sources.map((source) => ({ value: source.key, label: source.key }))
  ];
  return (
    <>
      <Subheading>{t("Node bars")}</Subheading>
      <CheckboxRow>
        <Checkbox checked={settings.showNodeBars} onChange={(event) => update({ showNodeBars: event.target.checked })}>{t("Show node bars")}</Checkbox>
        <Checkbox disabled={disabled} checked={settings.nodeBarTips} onChange={(event) => update({ nodeBarTips: event.target.checked })}>{t("At leaves too")}</Checkbox>
      </CheckboxRow>
      {settings.showNodeBars && problem && <Note warning>{t("Node bars are drawn only in the rectangular and circular layouts, with branch lengths.")}</Note>}
      <AppearanceControlRow label={t("Interval")}>
        <Select disabled={disabled} value={sources.some((source) => source.key === settings.nodeBarSource) ? settings.nodeBarSource : ""} options={sourceOptions} onChange={(nodeBarSource) => update({ nodeBarSource })} />
      </AppearanceControlRow>
      <AppearanceControlRow label={t("Style")}>
        <Select disabled={disabled} value={settings.nodeBarStyle} options={translateOptions(nodeBarStyleOptions, t)} onChange={(nodeBarStyle) => update({ nodeBarStyle })} />
      </AppearanceControlRow>
      {!errorBar && (
        <CompactRow label={t("Fill")} disabled={disabled}>
          <SwatchPicker label={t("Fill color")} value={settings.nodeBarColor} disabled={disabled} onChange={updateColor("nodeBarColor")} />
          <InputNumber disabled={disabled} value={settings.nodeBarOpacity} min={0} max={1} step={0.05} onChange={(nodeBarOpacity) => update({ nodeBarOpacity: nodeBarOpacity ?? 1 })} />
        </CompactRow>
      )}
      <CompactRow label={errorBar ? t("Line") : t("Border")} disabled={disabled}>
        <SwatchPicker label={errorBar ? t("Line color") : t("Border color")} value={settings.nodeBarBorderColor} disabled={disabled} outline={!errorBar} onChange={updateColor("nodeBarBorderColor")} />
        <PxInput value={settings.nodeBarBorderWidth} min={0} step={0.5} onChange={(nodeBarBorderWidth) => update({ nodeBarBorderWidth })} />
      </CompactRow>
      <FieldPair items={[
        { label: errorBar ? t("Cap length") : t("Thickness"), children: <PxInput value={settings.nodeBarThickness} min={0} step={1} onChange={(nodeBarThickness) => update({ nodeBarThickness })} /> },
        ...(errorBar ? [{ label: t("Opacity"), children: <InputNumber disabled={disabled} value={settings.nodeBarOpacity} min={0} max={1} step={0.05} onChange={(nodeBarOpacity) => update({ nodeBarOpacity: nodeBarOpacity ?? 1 })} /> }] : [])
      ]} />
    </>
  );
}

// Geological time scale: a timescale dataset made from the ICS chart for the tree's age range.
function GeologicalTimescaleControls({ settings, timeTree, update, onAddDatasetText }) {
  const { t } = useLanguage();
  const [ranks, setRanks] = useState(["era", "period"]);
  const [message, setMessage] = useState("");
  const isDate = settings.timeDirection === "date";
  const inMa = icsUnitPattern.test(String(settings.timeUnit || "").trim());
  const ready = !isDate && inMa && Boolean(onAddDatasetText);

  function addTimescale() {
    const text = icsTimescaleText({ ranks, ...shownAgeRange(timeTree.info, timeTree.scale, timeTree.intervals) });
    if (!text) {
      setMessage(t("No interval of these ranks falls within the tree's ages."));
      return;
    }
    setMessage("");
    onAddDatasetText(text, `Geological time scale (ICS ${icsChartVersion})`);
    // The bands are drawn with the time axis.
    if (!settings.showTimeAxis) update({ showTimeAxis: true });
  }

  return (
    <>
      <Subheading>{t("Geological time scale")}</Subheading>
      {isDate && <Note>{t("The geological time scale needs ages before present, not dates.")}</Note>}
      {!isDate && !inMa && <Note>{t("Set Unit to Ma to add the geological time scale: its ages are in millions of years.")}</Note>}
      <AppearanceControlRow label={t("Ranks")}>
        <Select
          mode="multiple"
          disabled={!ready}
          value={ranks}
          options={translateOptions(icsRankOptions, t)}
          onChange={setRanks}
        />
      </AppearanceControlRow>
      <Button disabled={!ready || !ranks.length} onClick={addTimescale}>{t("Add as dataset")}</Button>
      {message && <Note warning>{message}</Note>}
      <Note>{t("Ages and colors: International Chronostratigraphic Chart v{version}, © International Commission on Stratigraphy, CC BY 4.0.", { version: icsChartVersion })}</Note>
    </>
  );
}

// The Time Tree section: whether branch lengths are time and how ages are shown, the axis drawn
// under (or over) the tree, and its grid.
export function TimeTreeControls({ settings, timeTree, update, updateColor, onAddDatasetText }) {
  const { t } = useLanguage();
  const info = timeTree?.info;
  const active = Boolean(timeTree?.active);
  const problem = timeAxisProblem(settings);
  const unit = String(settings.timeUnit || "").trim();
  const rootAge = active && timeTree.scale ? formatTimeValue(timeTree.scale.value(info.height), null) : null;

  return (
    <Form layout="vertical" className="appearance-form">
      <Note>{detectionText(info, t)}</Note>
      <AppearanceControlRow label={t("Branch lengths are time")}>
        <Select
          value={settings.branchLengthsAreTime}
          options={translateOptions(branchLengthsAreTimeOptions, t)}
          onChange={(branchLengthsAreTime) => update({ branchLengthsAreTime })}
        />
      </AppearanceControlRow>

      {active ? (
        <>
          <Subheading>{t("Ages")}</Subheading>
          <AppearanceControlRow label={t("Scale")}>
            <Select value={settings.timeScaleMode} options={translateOptions(timeScaleModeOptions, t)} onChange={(timeScaleMode) => update({ timeScaleMode })} />
          </AppearanceControlRow>
          {settings.timeScaleMode === "root-age" ? (
            <AppearanceControlRow label={t("Root age")}>
              <InputNumber value={settings.timeRootAge ?? null} min={0} placeholder={formatTimeValue(info.height, null)} onChange={(timeRootAge) => update({ timeRootAge: timeRootAge ?? null })} />
            </AppearanceControlRow>
          ) : (
            <AppearanceControlRow label={t("Factor")}>
              <InputNumber value={settings.timeScaleFactor} min={0} step={0.1} onChange={(timeScaleFactor) => update({ timeScaleFactor: timeScaleFactor ?? 1 })} />
            </AppearanceControlRow>
          )}
          <AppearanceControlRow label={t("Count as")}>
            <Select value={settings.timeDirection} options={translateOptions(timeDirectionOptions, t)} onChange={(timeDirection) => update({ timeDirection })} />
          </AppearanceControlRow>
          <FieldPair items={[
            {
              label: settings.timeDirection === "date" ? t("Date of youngest leaf") : t("Age of youngest leaf"),
              children: <InputNumber value={settings.timeOffset} onChange={(timeOffset) => update({ timeOffset: timeOffset ?? 0 })} />
            },
            {
              label: t("Unit"),
              children: <Input value={settings.timeUnit} placeholder={t("e.g. Ma")} onChange={(event) => update({ timeUnit: event.target.value })} />
            }
          ]} />
          {rootAge !== null && <Note>{t("Root: {value}", { value: unit ? `${rootAge} ${unit}` : rootAge })}</Note>}
          {timeTree.mismatch && (
            <Note warning>{t("Many age intervals do not contain their node's age: the branch lengths may not be in the same units as the intervals.")}</Note>
          )}
          <NodeBarControls settings={settings} timeTree={timeTree} update={update} updateColor={updateColor} />
          <GeologicalTimescaleControls settings={settings} timeTree={timeTree} update={update} onAddDatasetText={onAddDatasetText} />
        </>
      ) : (
        <Note>{t("Ages and node bars are shown only when branch lengths are time; until then the axis measures distance from the root.")}</Note>
      )}

      <Subheading>{t("Axis")}</Subheading>
      <Checkbox checked={settings.showTimeAxis} onChange={(event) => update({ showTimeAxis: event.target.checked })}>
        {active ? t("Show time axis") : t("Show distance axis")}
      </Checkbox>
      {settings.showTimeAxis && problem && <Note warning>{t(axisProblemText[problem])}</Note>}
      {settings.layout === "rectangular" && (
        <AppearanceControlRow label={t("Position")}>
          <Select value={settings.timeAxisPosition} options={translateOptions(axisPositionOptions, t)} onChange={(timeAxisPosition) => update({ timeAxisPosition })} />
        </AppearanceControlRow>
      )}
      <FieldPair items={[
        { label: t("Tick interval"), children: <AutoNumber value={settings.timeAxisInterval} min={0} step={1} onChange={(timeAxisInterval) => update({ timeAxisInterval })} /> },
        { label: t("Minor ticks"), children: <InputNumber value={settings.timeAxisMinorTicks} min={0} max={20} precision={0} onChange={(timeAxisMinorTicks) => update({ timeAxisMinorTicks: timeAxisMinorTicks ?? 0 })} /> }
      ]} />
      <CompactRow label={t("Text")}>
        <PtInput value={settings.timeAxisFontSize} onChange={(timeAxisFontSize) => update({ timeAxisFontSize })} />
        <SwatchPicker label={t("Axis color")} value={settings.timeAxisColor} onChange={updateColor("timeAxisColor")} />
      </CompactRow>
      <FieldPair items={[
        { label: t("Line width"), children: <PxInput value={settings.timeAxisLineWidth} min={0.5} step={0.5} onChange={(timeAxisLineWidth) => update({ timeAxisLineWidth })} /> },
        { label: t("Decimal places"), children: <AutoNumber value={settings.timeAxisDecimals} min={0} max={12} precision={0} onChange={(timeAxisDecimals) => update({ timeAxisDecimals })} /> }
      ]} />
      <AppearanceControlRow label={t("Title")}>
        <Input value={settings.timeAxisTitle} placeholder={active && unit ? unit : ""} onChange={(event) => update({ timeAxisTitle: event.target.value })} />
      </AppearanceControlRow>

      <Subheading>{t("Grid")}</Subheading>
      <TimeGridControls settings={settings} update={update} updateColor={updateColor} />
    </Form>
  );
}

// The grid of the time axis: in the Time Tree section and again in a timescale dataset's settings,
// both editing the same view settings. In the dataset's settings (`inCard`) the grid is switched on
// and off in the card's title, and its options are switches.
export function TimeGridControls({ settings, update, updateColor, inCard = false }) {
  const { t } = useLanguage();
  return (
    <>
      {!inCard && (
        <Checkbox checked={settings.showTimeGrid} onChange={(event) => update({ showTimeGrid: event.target.checked })}>
          {t("Show grid with the axis")}
        </Checkbox>
      )}
      <AppearanceControlRow label={t("Style")}>
        <Select disabled={!settings.showTimeGrid} value={settings.timeGridStyle} options={translateOptions(gridStyleOptions, t)} onChange={(timeGridStyle) => update({ timeGridStyle })} />
      </AppearanceControlRow>
      <CompactRow label={t("Line")} disabled={!settings.showTimeGrid}>
        <SwatchPicker label={t("Grid color")} value={settings.timeGridColor} disabled={!settings.showTimeGrid} onChange={updateColor("timeGridColor")} />
        <PxInput value={settings.timeGridWidth} min={0.1} step={0.1} onChange={(timeGridWidth) => update({ timeGridWidth })} />
      </CompactRow>
      {inCard
        ? <DatasetToggleRow label={t("At minor ticks")} disabled={!settings.showTimeGrid} checked={settings.timeGridMinor} onChange={(timeGridMinor) => update({ timeGridMinor })} />
        : <Checkbox disabled={!settings.showTimeGrid} checked={settings.timeGridMinor} onChange={(event) => update({ timeGridMinor: event.target.checked })}>{t("At minor ticks")}</Checkbox>}
    </>
  );
}
