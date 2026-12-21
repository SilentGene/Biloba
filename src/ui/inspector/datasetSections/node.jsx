import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl, DatasetNumberInput, DatasetSwatch } from "../datasetControls.jsx";
import { symbolShapeOptions } from "../../../model/settings.js";
import { msg, translateOptions } from "../../../i18n.jsx";

const nodeScopeOptions = [
  { value: "node", label: msg("Node") },
  { value: "clade", label: msg("Clade") }
];

const nodeShapeOptions = symbolShapeOptions.map((option) => ({ value: option.label, label: option.label }));
// value stays the English word (it is written into the dataset); only the label is translated.

// Settings of a node symbol dataset. They apply to every row that leaves the same column empty.
export function addNodeSections({ config, dataset, sections, update, t }) {
  if (dataset.type !== "NODE") return;
  const shape = String(config("node", "shape", "Circle"));
  const shapeValue = nodeShapeOptions.find((option) => option.value.toLowerCase() === shape.toLowerCase())?.value;
  sections.push({
    key: "node", label: t("Symbols"), children: (
      <>
        <AppearanceControlRow label={t("Scope")}><Select value={String(config("node", "scope", "node")).toLowerCase()} options={translateOptions(nodeScopeOptions, t)} onChange={(value) => update("node", "scope", value)} /></AppearanceControlRow>
        <AppearanceControlRow label={t("Shape")}><Select value={shapeValue} options={translateOptions(nodeShapeOptions, t)} onChange={(value) => update("node", "shape", value)} /></AppearanceControlRow>
        <DatasetNumberControl label={t("Size")} value={config("node", "node_size", 4)} min={0.5} max={100} step={0.5} suffix="px" onChange={(value) => update("node", "node_size", value)} />
        <DatasetColorControl label={t("Fill")} value={config("node", "fill", "#000000")} onChange={(value) => update("node", "fill", value)} />
        <CompactRow label={t("Border")}>
          <DatasetNumberInput label={t("Border width")} value={config("node", "border_width", 1)} min={0} max={50} step={0.5} suffix="px" onChange={(value) => update("node", "border_width", value)} />
          <DatasetSwatch label={t("Border color")} outline value={config("node", "border_color", "#000000")} onChange={(value) => update("node", "border_color", value)} />
        </CompactRow>
      </>
    )
  });
}
