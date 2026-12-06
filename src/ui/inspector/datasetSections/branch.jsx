import { Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl } from "../datasetControls.jsx";

const branchScopeOptions = [
  { value: "node", label: "Node" },
  { value: "clade", label: "Clade" }
];

const lineStyleOptions = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" }
];

// Settings sections for a branch style dataset. They apply to every row that leaves the same
// column empty.
export function addBranchSections({ commonName, config, dataset, sections, update }) {
  if (dataset.type !== "BRANCH") return;
  sections.push(
    { key: "general", label: "General", children: <div className="appearance-form">{commonName}</div> },
    {
      key: "branch", label: "Branches", children: (
        <div className="appearance-form">
          <AppearanceControlRow label="Scope"><Select value={String(config("branch", "scope", "node")).toLowerCase()} options={branchScopeOptions} onChange={(value) => update("branch", "scope", value)} /></AppearanceControlRow>
          <DatasetColorControl label="Color" value={config("branch", "color", "#000000")} onChange={(value) => update("branch", "color", value)} />
          <AppearanceControlRow label="Line style"><Select value={String(config("branch", "line_style", "solid")).toLowerCase()} options={lineStyleOptions} onChange={(value) => update("branch", "line_style", value)} /></AppearanceControlRow>
          <DatasetNumberControl label="Width" value={config("branch", "width", 1)} min={0.1} max={20} step={0.1} suffix="×" onChange={(value) => update("branch", "width", value)} />
        </div>
      )
    }
  );
}
