import { Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl } from "../datasetControls.jsx";
import { symbolShapeOptions } from "../../../model/settings.js";

const nodeScopeOptions = [
  { value: "node", label: "Node" },
  { value: "clade", label: "Clade" }
];

const nodeShapeOptions = symbolShapeOptions.map((option) => ({ value: option.label, label: option.label }));

// Settings sections for a node symbol dataset. They apply to every row that leaves the same
// column empty.
export function addNodeSections({ commonName, config, dataset, sections, update }) {
  if (dataset.type !== "NODE") return;
  const shape = String(config("node", "shape", "Circle"));
  const shapeValue = nodeShapeOptions.find((option) => option.value.toLowerCase() === shape.toLowerCase())?.value;
  sections.push(
    { key: "general", label: "General", children: <div className="appearance-form">{commonName}</div> },
    {
      key: "node", label: "Symbols", children: (
        <div className="appearance-form">
          <AppearanceControlRow label="Scope"><Select value={String(config("node", "scope", "node")).toLowerCase()} options={nodeScopeOptions} onChange={(value) => update("node", "scope", value)} /></AppearanceControlRow>
          <AppearanceControlRow label="Shape"><Select value={shapeValue} options={nodeShapeOptions} onChange={(value) => update("node", "shape", value)} /></AppearanceControlRow>
          <DatasetNumberControl label="Size" value={config("node", "node_size", 4)} min={0.5} max={100} step={0.5} suffix="px" onChange={(value) => update("node", "node_size", value)} />
          <DatasetColorControl label="Fill" value={config("node", "fill", "#000000")} onChange={(value) => update("node", "fill", value)} />
          <DatasetColorControl label="Border color" value={config("node", "border_color", "#000000")} onChange={(value) => update("node", "border_color", value)} />
          <DatasetNumberControl label="Border width" value={config("node", "border_width", 1)} min={0} max={50} step={0.5} suffix="px" onChange={(value) => update("node", "border_width", value)} />
        </div>
      )
    }
  );
}
