import { Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColorControl, DatasetNumberControl } from "../datasetControls.jsx";
import { msg, translateOptions } from "../../../i18n.jsx";

const branchScopeOptions = [
  { value: "node", label: msg("Node") },
  { value: "clade", label: msg("Clade") }
];

const lineStyleOptions = [
  { value: "solid", label: msg("Solid") },
  { value: "dashed", label: msg("Dashed") },
  { value: "dotted", label: msg("Dotted") }
];

// Settings sections for a branch style dataset. They apply to every row that leaves the same
// column empty.
export function addBranchSections({ commonName, config, dataset, sections, update, t }) {
  if (dataset.type !== "BRANCH") return;
  sections.push(
    { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}</div> },
    {
      key: "branch", label: t("Branches"), children: (
        <div className="appearance-form">
          <AppearanceControlRow label={t("Scope")}><Select value={String(config("branch", "scope", "node")).toLowerCase()} options={translateOptions(branchScopeOptions, t)} onChange={(value) => update("branch", "scope", value)} /></AppearanceControlRow>
          <DatasetColorControl label={t("Color")} value={config("branch", "color", "#000000")} onChange={(value) => update("branch", "color", value)} />
          <AppearanceControlRow label={t("Line style")}><Select value={String(config("branch", "line_style", "solid")).toLowerCase()} options={translateOptions(lineStyleOptions, t)} onChange={(value) => update("branch", "line_style", value)} /></AppearanceControlRow>
          <DatasetNumberControl label={t("Width")} value={config("branch", "width", 1)} min={0.1} max={20} step={0.1} suffix="×" onChange={(value) => update("branch", "width", value)} />
        </div>
      )
    }
  );
}
