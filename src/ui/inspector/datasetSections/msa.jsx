import { Checkbox, Select } from "antd";
import { AppearanceControlRow, CompactRow, FieldPair } from "../controls.jsx";
import { msg, useLanguage } from "../../../i18n.jsx";
import { DatasetNumberInput, DatasetSwatch } from "../datasetControls.jsx";
import { parseDatasetBoolean } from "../../../datasets/config.js";
import { msaAlignmentLength, msaReferenceIds, msaSchemeName, msaWindow } from "../../../datasets/msa.js";

const schemeLabels = [
  ["auto", msg("Automatic")],
  ["none", msg("None")],
  ["clustal", msg("ClustalX")],
  ["zappo", msg("Zappo")],
  ["taylor", msg("Taylor")],
  ["hydrophobicity", msg("Hydrophobicity")],
  ["helix", msg("Helix propensity")],
  ["strand", msg("Strand propensity")],
  ["turn", msg("Turn propensity")],
  ["buried", msg("Buried index")],
  ["nucleotide", msg("Nucleotide")],
  ["custom", msg("Custom (custom_colors)")]
];

const highlightLabels = [
  ["none", msg("None")],
  ["consensus", msg("Consensus")],
  ["reference", msg("Reference sequences")]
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
export function addMsaSections({ commonName, config, dataset, marginControl, sections, update, t }) {
  if (dataset.type !== "MSA") return;
  const flag = (section, key, fallback) => parseDatasetBoolean(config(section, key, fallback), fallback);
  const length = msaAlignmentLength(dataset);
  const window = msaWindow(dataset);
  const hasCustomColors = Boolean(dataset.config?.general?.custom_colors);
  const schemes = schemeLabels.filter(([key]) => key !== "custom" || hasCustomColors || msaSchemeName(dataset) === "custom");
  const highlight = String(config("highlight", "highlight", "none") || "none").toLowerCase();
  sections.push(
    { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}{marginControl}</div> },
    {
      key: "alignment", label: t("Alignment"), children: (
        <div className="appearance-form">
          <AppearanceControlRow label={t("Color scheme")}>
            <TranslatedSelect value={String(config("general", "color_scheme", "auto")).toLowerCase()} options={schemes} onChange={(value) => update("general", "color_scheme", value === "auto" ? undefined : value)} />
          </AppearanceControlRow>
          <FieldPair items={[
            { label: t("Start position"), children: <DatasetNumberInput label={t("Start position")} value={window.start + 1} min={1} max={length} onChange={(value) => update("general", "start_position", value)} /> },
            { label: t("End position"), children: <DatasetNumberInput label={t("End position")} value={window.end} min={1} max={length} onChange={(value) => update("general", "end_position", value)} /> }
          ]} />
          <AppearanceControlRow label={t("Font size factor")}>
            <DatasetNumberInput label={t("Font size factor")} value={config("general", "size_factor", 1)} min={0.1} max={4} step={0.1} suffix="×" onChange={(value) => update("general", "size_factor", value)} />
          </AppearanceControlRow>
          <Checkbox checked={flag("general", "show_residues", true)} onChange={(event) => update("general", "show_residues", event.target.checked)}>{t("Show residue letters")}</Checkbox>
          <Checkbox checked={flag("general", "inverse_gaps", false)} onChange={(event) => update("general", "inverse_gaps", event.target.checked)}>{t("Inverse gaps")}</Checkbox>
          <Checkbox checked={flag("general", "show_ruler", true)} onChange={(event) => update("general", "show_ruler", event.target.checked)}>{t("Show position ruler")}</Checkbox>
        </div>
      )
    },
    {
      key: "highlight", label: t("Dotted highlights"), children: (
        <div className="appearance-form">
          <AppearanceControlRow label={t("Compare with")}>
            <TranslatedSelect value={highlight} options={highlightLabels} onChange={(value) => update("highlight", "highlight", value === "none" ? undefined : value)} />
          </AppearanceControlRow>
          <AppearanceControlRow label={t("References")}>
            <ReferenceSelect dataset={dataset} onChange={(value) => update("highlight", "references", value)} />
          </AppearanceControlRow>
          <Checkbox disabled={highlight === "none"} checked={flag("highlight", "highlight_disagreements", false)} onChange={(event) => update("highlight", "highlight_disagreements", event.target.checked)}>{t("Dot matching residues instead")}</Checkbox>
          <Checkbox disabled={highlight === "none"} checked={flag("highlight", "colored_dots", true)} onChange={(event) => update("highlight", "colored_dots", event.target.checked)}>{t("Colored dots")}</Checkbox>
          <Checkbox checked={flag("highlight", "mark_references", false)} onChange={(event) => update("highlight", "mark_references", event.target.checked)}>{t("Mark references with a box")}</Checkbox>
          {flag("highlight", "mark_references", false) && (
            <CompactRow label={t("Box")}>
              <DatasetSwatch label={t("Fill color")} value={config("highlight", "reference_fill", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_fill", value)} />
              <DatasetSwatch label={t("Border color")} outline value={config("highlight", "reference_border_color", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_border_color", value)} />
              <DatasetNumberInput label={t("Border width")} value={config("highlight", "reference_border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("highlight", "reference_border_width", value)} />
            </CompactRow>
          )}
        </div>
      )
    },
    {
      key: "consensus", label: t("Consensus"), children: (
        <div className="appearance-form">
          <Checkbox checked={flag("consensus", "show_consensus", true)} onChange={(event) => update("consensus", "show_consensus", event.target.checked)}>{t("Show consensus")}</Checkbox>
          <AppearanceControlRow label={t("Consensus threshold")}>
            <DatasetNumberInput label={t("Consensus threshold")} value={config("consensus", "consensus_threshold", 50)} min={0} max={100} step={5} suffix="%" onChange={(value) => update("consensus", "consensus_threshold", value)} />
          </AppearanceControlRow>
          <Checkbox checked={flag("consensus", "ignore_gaps", false)} onChange={(event) => update("consensus", "ignore_gaps", event.target.checked)}>{t("Ignore gaps")}</Checkbox>
          <Checkbox checked={flag("consensus", "show_conservation", true)} onChange={(event) => update("consensus", "show_conservation", event.target.checked)}>{t("Show conservation graph")}</Checkbox>
          <Checkbox disabled={!flag("consensus", "show_conservation", true)} checked={flag("consensus", "conservation_colors", false)} onChange={(event) => update("consensus", "conservation_colors", event.target.checked)}>{t("Color graph by conservation")}</Checkbox>
        </div>
      )
    }
  );
}
