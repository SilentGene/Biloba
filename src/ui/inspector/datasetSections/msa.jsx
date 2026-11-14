import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { useLanguage } from "../../../i18n.jsx";
import { DatasetNumberInput, DatasetSwatch } from "../datasetControls.jsx";
import { parseDatasetBoolean } from "../../../datasets/config.js";
import { msaAlignmentLength, msaReferenceIds, msaSchemeName, msaWindow } from "../../../datasets/msa.js";

const schemeLabels = [
  ["auto", "Automatic"],
  ["none", "None"],
  ["clustal", "ClustalX"],
  ["zappo", "Zappo"],
  ["taylor", "Taylor"],
  ["hydrophobicity", "Hydrophobicity"],
  ["helix", "Helix propensity"],
  ["strand", "Strand propensity"],
  ["turn", "Turn propensity"],
  ["buried", "Buried index"],
  ["nucleotide", "Nucleotide"],
  ["custom", "Custom (custom_colors)"]
];

const highlightLabels = [
  ["none", "None"],
  ["consensus", "Consensus"],
  ["reference", "Reference sequences"]
];

// A select whose option texts are translated (its dropdown renders outside #root).
function TranslatedSelect({ value, options, onChange, ...rest }) {
  const { t } = useLanguage();
  return <Select value={value} options={options.map(([key, label]) => ({ value: key, label: t(label) }))} onChange={onChange} {...rest} />;
}

function ReferenceSelect({ dataset, onChange }) {
  const { t } = useLanguage();
  return (
    <Select
      mode="multiple"
      allowClear
      showSearch
      placeholder={t("Choose sequences")}
      value={msaReferenceIds(dataset)}
      options={(dataset.rows || []).map((row) => ({ value: row.id, label: row.id }))}
      onChange={(values) => onChange(values.length ? values : undefined)}
    />
  );
}

// Settings sections for a multiple sequence alignment dataset.
export function addMsaSections({ commonName, config, dataset, marginControl, sections, update }) {
  if (dataset.type !== "MSA") return;
  const flag = (section, key, fallback) => parseDatasetBoolean(config(section, key, fallback), fallback);
  const length = msaAlignmentLength(dataset);
  const window = msaWindow(dataset);
  const hasCustomColors = Boolean(dataset.config?.general?.custom_colors);
  const schemes = schemeLabels.filter(([key]) => key !== "custom" || hasCustomColors || msaSchemeName(dataset) === "custom");
  const highlight = String(config("highlight", "highlight", "none") || "none").toLowerCase();
  sections.push(
    { key: "general", label: "General", children: <div className="appearance-form">{commonName}{marginControl}</div> },
    {
      key: "alignment", label: "Alignment", children: (
        <div className="appearance-form">
          <AppearanceControlRow label="Color scheme">
            <TranslatedSelect value={String(config("general", "color_scheme", "auto")).toLowerCase()} options={schemes} onChange={(value) => update("general", "color_scheme", value === "auto" ? undefined : value)} />
          </AppearanceControlRow>
          <FieldPair items={[
            { label: "Start position", children: <DatasetNumberInput label="Start position" value={window.start + 1} min={1} max={length} onChange={(value) => update("general", "start_position", value)} /> },
            { label: "End position", children: <DatasetNumberInput label="End position" value={window.end} min={1} max={length} onChange={(value) => update("general", "end_position", value)} /> }
          ]} />
          <AppearanceControlRow label="Font size factor">
            <DatasetNumberInput label="Font size factor" value={config("general", "size_factor", 1)} min={0.1} max={4} step={0.1} suffix="×" onChange={(value) => update("general", "size_factor", value)} />
          </AppearanceControlRow>
          <Checkbox checked={flag("general", "show_residues", true)} onChange={(event) => update("general", "show_residues", event.target.checked)}>Show residue letters</Checkbox>
          <Checkbox checked={flag("general", "inverse_gaps", false)} onChange={(event) => update("general", "inverse_gaps", event.target.checked)}>Inverse gaps</Checkbox>
          <Checkbox checked={flag("general", "show_ruler", true)} onChange={(event) => update("general", "show_ruler", event.target.checked)}>Show position ruler</Checkbox>
        </div>
      )
    },
    {
      key: "highlight", label: "Dotted highlights", children: (
        <div className="appearance-form">
          <AppearanceControlRow label="Compare with">
            <TranslatedSelect value={highlight} options={highlightLabels} onChange={(value) => update("highlight", "highlight", value === "none" ? undefined : value)} />
          </AppearanceControlRow>
          <AppearanceControlRow label="References">
            <ReferenceSelect dataset={dataset} onChange={(value) => update("highlight", "references", value)} />
          </AppearanceControlRow>
          <Checkbox disabled={highlight === "none"} checked={flag("highlight", "highlight_disagreements", false)} onChange={(event) => update("highlight", "highlight_disagreements", event.target.checked)}>Dot matching residues instead</Checkbox>
          <Checkbox disabled={highlight === "none"} checked={flag("highlight", "colored_dots", true)} onChange={(event) => update("highlight", "colored_dots", event.target.checked)}>Colored dots</Checkbox>
          <Checkbox checked={flag("highlight", "mark_references", false)} onChange={(event) => update("highlight", "mark_references", event.target.checked)}>Mark references with a box</Checkbox>
          {flag("highlight", "mark_references", false) && (
            <CompactRow label="Box">
              <DatasetSwatch label="Fill color" value={config("highlight", "reference_fill", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_fill", value)} />
              <DatasetSwatch label="Border color" outline value={config("highlight", "reference_border_color", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_border_color", value)} />
              <DatasetNumberInput label="Border width" value={config("highlight", "reference_border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("highlight", "reference_border_width", value)} />
            </CompactRow>
          )}
        </div>
      )
    },
    {
      key: "consensus", label: "Consensus", children: (
        <div className="appearance-form">
          <Checkbox checked={flag("consensus", "show_consensus", true)} onChange={(event) => update("consensus", "show_consensus", event.target.checked)}>Show consensus</Checkbox>
          <AppearanceControlRow label="Consensus threshold">
            <DatasetNumberInput label="Consensus threshold" value={config("consensus", "consensus_threshold", 50)} min={0} max={100} step={5} suffix="%" onChange={(value) => update("consensus", "consensus_threshold", value)} />
          </AppearanceControlRow>
          <Checkbox checked={flag("consensus", "ignore_gaps", false)} onChange={(event) => update("consensus", "ignore_gaps", event.target.checked)}>Ignore gaps</Checkbox>
          <Checkbox checked={flag("consensus", "show_conservation", true)} onChange={(event) => update("consensus", "show_conservation", event.target.checked)}>Show conservation graph</Checkbox>
          <Checkbox disabled={!flag("consensus", "show_conservation", true)} checked={flag("consensus", "conservation_colors", false)} onChange={(event) => update("consensus", "conservation_colors", event.target.checked)}>Color graph by conservation</Checkbox>
        </div>
      )
    }
  );
}
