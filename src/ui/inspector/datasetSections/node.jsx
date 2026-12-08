import { Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl } from "../datasetControls.jsx";
import { symbolShapeOptions } from "../../../model/settings.js";
import { msg, translateOptions } from "../../../i18n.jsx";

const nodeScopeOptions = [
  { value: "node", label: msg("Node") },
  { value: "clade", label: msg("Clade") }
];

const nodeShapeOptions = symbolShapeOptions.map((option) => ({ value: option.label, label: option.label }));
// value stays the English word (it is written into the dataset); only the label is translated.

// Settings sections for a node symbol dataset. They apply to every row that leaves the same
// column empty.
export function addNodeSections({ commonName, config, dataset, sections, update, t }) {
  if (dataset.type !== "NODE") return;
  const shape = String(config("node", "shape", "Circle"));
  const shapeValue = nodeShapeOptions.find((option) => option.value.toLowerCase() === shape.toLowerCase())?.value;
  sections.push(
    { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}</div> },
    {
      key: "node", label: t("Symbols"), children: (
        <div className="appearance-form">
          <AppearanceControlRow label={t("Scope")}><Select value={String(config("node", "scope", "node")).toLowerCase()} options={translateOptions(nodeScopeOptions, t)} onChange={(value) => update("node", "scope", value)} /></AppearanceControlRow>
          <AppearanceControlRow label={t("Shape")}><Select value={shapeValue} options={translateOptions(nodeShapeOptions, t)} onChange={(value) => update("node", "shape", value)} /></AppearanceControlRow>
          <DatasetNumberControl label={t("Size")} value={config("node", "node_size", 4)} min={0.5} max={100} step={0.5} suffix="px" onChange={(value) => update("node", "node_size", value)} />
          <DatasetColorControl label={t("Fill")} value={config("node", "fill", "#000000")} onChange={(value) => update("node", "fill", value)} />
          <DatasetColorControl label={t("Border color")} value={config("node", "border_color", "#000000")} onChange={(value) => update("node", "border_color", value)} />
          <DatasetNumberControl label={t("Border width")} value={config("node", "border_width", 1)} min={0} max={50} step={0.5} suffix="px" onChange={(value) => update("node", "border_width", value)} />
        </div>
      )
    }
  );
}
