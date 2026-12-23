import { ConfigProvider, Segmented, Switch, Tooltip } from "antd";
import {
  Activity, ArrowBigRight, ChartColumn, Columns3, Dna, Ellipsis, GitBranch, Grid2x2, Grid3x3, Hash, Heading, Info, Layers, Minus, Palette, RectangleVertical, Ruler,
  Shapes, SlidersHorizontal, Square, SquareDashed, Tag, Type
} from "lucide-react";
import { CompactRow } from "./controls.jsx";
import { parseDatasetBoolean } from "../../datasets/config.js";
import { labelAttachableTypes } from "../../datasets/tracks.js";
import {
  DatasetNameControl,
  DatasetNumberControl,
  DatasetNumberInput,
  DatasetOffsetRow,
  DatasetSwatch,
  DatasetToggleRow,
  datasetConfigValue
} from "./datasetControls.jsx";
import { addNodeSections } from "./datasetSections/node.jsx";
import { addBranchSections } from "./datasetSections/branch.jsx";
import { addColoredRangeSections } from "./datasetSections/coloredRange.jsx";
import { addColoredStripSections } from "./datasetSections/coloredStrip.jsx";
import { addHeatmapSections } from "./datasetSections/heatmap.jsx";
import { addBarSections } from "./datasetSections/bar.jsx";
import { addBinarySections } from "./datasetSections/binary.jsx";
import { addGeneOrderSections } from "./datasetSections/geneOrder.jsx";
import { addMsaSections } from "./datasetSections/msa.jsx";
import { addTimescaleSections } from "./datasetSections/timescale.jsx";
import { useLanguage } from "../../i18n.jsx";

// The icon of each card, by section key.
const sectionIcons = {
  general: SlidersHorizontal,
  value: Hash,
  cell: Grid3x3,
  colname: Type,
  label: Tag,
  bar: ChartColumn,
  colors: Palette,
  columns: Columns3,
  symbol: Shapes,
  node: Shapes,
  branch: GitBranch,
  range: Square,
  border: SquareDashed,
  strip: RectangleVertical,
  title: Heading,
  band: Layers,
  grid: Grid2x2,
  gene: ArrowBigRight,
  line: Minus,
  axis: Ruler,
  alignment: Dna,
  highlight: Ellipsis,
  consensus: Activity
};

// Types whose settings can be written into every row or only be the default for empty cells.
const elementModeTypes = ["NODE", "BRANCH", "COLORED_RANGE", "COLORED_STRIP"];

// One group of settings. `toggle` puts the group's "Show …" switch into its title; while it is off
// the settings below are dimmed but stay editable.
function SettingsCard({ section }) {
  const Icon = sectionIcons[section.key];
  const { toggle } = section;
  return (
    <section className={`dataset-card${toggle && !toggle.checked ? " is-off" : ""}`}>
      <header className="dataset-card-head">
        {Icon && <Icon size={14} strokeWidth={1.9} aria-hidden="true" />}
        <h4>{section.label}</h4>
        {toggle && (
          <Tooltip title={toggle.label} mouseEnterDelay={0.5}>
            <Switch size="small" checked={toggle.checked} onChange={toggle.onChange} aria-label={toggle.label} />
          </Tooltip>
        )}
      </header>
      <div className="dataset-card-body appearance-form">{section.children}</div>
    </section>
  );
}

// One dataset's settings (DatasetSettingsDialog): its name and, for style types, where changes
// go, then the settings in cards.
export function DatasetEditorPanel({ dataset, onConfigChange, elementMode, onElementModeChange, viewSettings }) {
  const { t } = useLanguage();
  const config = (section, key, fallback) => datasetConfigValue(dataset, section, key, fallback);
  const flag = (section, key, fallback) => parseDatasetBoolean(config(section, key, fallback), fallback);

  const update = (section, key, value) => onConfigChange(section, { [key]: value });
  // The "Show …" switch of a card, written into `section`.`key`.
  const showToggle = (section, key, fallback, label) => ({
    label, checked: flag(section, key, fallback), onChange: (checked) => update(section, key, checked)
  });

  const marginControl = (
    <>
      <DatasetNumberControl label={t("Left margin")} value={config("general", "margin_left", 0)} step={0.25} onChange={(value) => update("general", "margin_left", value)} />
      {labelAttachableTypes.includes(dataset.type) && (
        <DatasetToggleRow label={t("Attach to leaf labels")} checked={flag("general", "attach_to_labels", false)} onChange={(checked) => update("general", "attach_to_labels", checked)} />
      )}
    </>
  );

  // The labels of bar and binary datasets.
  const labelSection = (section = "label") => ({
    key: "label",
    label: t("Labels"),
    toggle: showToggle(section, "show_labels", true, t("Show labels")),
    children: (
      <>
        <CompactRow label={t("Text")}>
          <DatasetNumberInput label={t("Font size")} value={config(section, "label_font_size", 10)} min={1} max={200} suffix="px" onChange={(value) => update(section, "label_font_size", value)} />
          <DatasetSwatch label={t("Color")} value={config(section, "label_color", "#000000")} onChange={(value) => update(section, "label_color", value)} />
        </CompactRow>
        <DatasetNumberControl label={t("Rotation")} value={config(section, "label_rotation", 0)} min={-360} max={360} suffix="°" onChange={(value) => update(section, "label_rotation", value)} />
        <DatasetOffsetRow
          x={config(section, "label_offset_x", 0)}
          y={config(section, "label_offset_y", 0)}
          onChangeX={(value) => update(section, "label_offset_x", value)}
          onChangeY={(value) => update(section, "label_offset_y", value)}
        />
      </>
    )
  });

  const sections = [];
  const context = { config, dataset, flag, labelSection, marginControl, sections, showToggle, t, update, viewSettings };
  addNodeSections(context);
  addBranchSections(context);
  addColoredRangeSections(context);
  addColoredStripSections(context);
  addHeatmapSections(context);
  addBarSections(context);
  addBinarySections(context);
  addGeneOrderSections(context);
  addMsaSections(context);
  addTimescaleSections(context);

  return (
    <ConfigProvider componentSize="small">
      <div className="dataset-panel-editor">
        <div className="dataset-panel-head">
          <div className="dataset-panel-name">
            <DatasetNameControl dataset={dataset} onChange={(name) => update("general", "name", name)} />
          </div>
          {elementModeTypes.includes(dataset.type) && (
            <div className="dataset-element-mode">
              <span>{t("Changes apply to")}</span>
              <Segmented
                size="small"
                value={elementMode}
                onChange={onElementModeChange}
                options={[
                  { value: "all", label: t("All rows") },
                  { value: "defaults", label: t("Empty cells only") }
                ]}
              />
              <Tooltip
                title={(
                  <ul className="dataset-element-mode-help">
                    <li>{t("All rows: a change is written into every row of the table.")}</li>
                    <li>{t("Empty cells only: it is used by the rows that leave that column empty.")}</li>
                  </ul>
                )}
              >
                <Info size={14} className="dataset-element-mode-info" aria-hidden="true" />
              </Tooltip>
            </div>
          )}
        </div>
        {sections.length > 0 && (
          <div className="dataset-cards">
            {sections.map((section) => <SettingsCard key={section.key} section={section} />)}
          </div>
        )}
      </div>
    </ConfigProvider>
  );
}
