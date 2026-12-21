import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { msg, useLanguage } from "../../../i18n.jsx";
import { DatasetNumberControl, DatasetNumberInput, DatasetSwatch, DatasetToggleRow } from "../datasetControls.jsx";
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

// Settings of a multiple sequence alignment dataset: where it goes, the alignment, the dotted
// highlights and the consensus.
export function addMsaSections({ config, dataset, flag, marginControl, sections, showToggle, update, t }) {
  if (dataset.type !== "MSA") return;
  const length = msaAlignmentLength(dataset);
  const window = msaWindow(dataset);
  const hasCustomColors = Boolean(dataset.config?.general?.custom_colors);
  const schemes = schemeLabels.filter(([key]) => key !== "custom" || hasCustomColors || msaSchemeName(dataset) === "custom");
  const highlight = String(config("highlight", "highlight", "none") || "none").toLowerCase();
  const markReferences = flag("highlight", "mark_references", false);
  sections.push(
    { key: "general", label: t("General"), children: marginControl },
    {
      key: "alignment", label: t("Alignment"), children: (
        <>
          <AppearanceControlRow label={t("Color scheme")}>
            <TranslatedSelect value={String(config("general", "color_scheme", "auto")).toLowerCase()} options={schemes} onChange={(value) => update("general", "color_scheme", value === "auto" ? undefined : value)} />
          </AppearanceControlRow>
          <DatasetNumberControl label={t("Start position")} value={window.start + 1} min={1} max={length} onChange={(value) => update("general", "start_position", value)} />
          <DatasetNumberControl label={t("End position")} value={window.end} min={1} max={length} onChange={(value) => update("general", "end_position", value)} />
          <DatasetNumberControl label={t("Font size factor")} value={config("general", "size_factor", 1)} min={0.1} max={4} step={0.1} suffix="×" onChange={(value) => update("general", "size_factor", value)} />
          <DatasetToggleRow label={t("Show residue letters")} checked={flag("general", "show_residues", true)} onChange={(checked) => update("general", "show_residues", checked)} />
          <DatasetToggleRow label={t("Inverse gaps")} checked={flag("general", "inverse_gaps", false)} onChange={(checked) => update("general", "inverse_gaps", checked)} />
          <DatasetToggleRow label={t("Show position ruler")} checked={flag("general", "show_ruler", true)} onChange={(checked) => update("general", "show_ruler", checked)} />
        </>
      )
    },
    {
      key: "highlight", label: t("Dotted highlights"), children: (
        <>
          <AppearanceControlRow label={t("Compare with")}>
            <TranslatedSelect value={highlight} options={highlightLabels} onChange={(value) => update("highlight", "highlight", value === "none" ? undefined : value)} />
          </AppearanceControlRow>
          <AppearanceControlRow label={t("References")}>
            <ReferenceSelect dataset={dataset} onChange={(value) => update("highlight", "references", value)} />
          </AppearanceControlRow>
          <DatasetToggleRow label={t("Dot matching residues instead")} disabled={highlight === "none"} checked={flag("highlight", "highlight_disagreements", false)} onChange={(checked) => update("highlight", "highlight_disagreements", checked)} />
          <DatasetToggleRow label={t("Colored dots")} disabled={highlight === "none"} checked={flag("highlight", "colored_dots", true)} onChange={(checked) => update("highlight", "colored_dots", checked)} />
          <DatasetToggleRow label={t("Mark references with a box")} checked={markReferences} onChange={(checked) => update("highlight", "mark_references", checked)} />
          {markReferences && (
            <CompactRow label={t("Box")}>
              <DatasetSwatch label={t("Fill color")} value={config("highlight", "reference_fill", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_fill", value)} />
              <DatasetSwatch label={t("Border color")} outline value={config("highlight", "reference_border_color", "#ff0000")} fallback="#ff0000" onChange={(value) => update("highlight", "reference_border_color", value)} />
              <DatasetNumberInput label={t("Border width")} value={config("highlight", "reference_border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("highlight", "reference_border_width", value)} />
            </CompactRow>
          )}
        </>
      )
    },
    {
      key: "consensus", label: t("Consensus"), toggle: showToggle("consensus", "show_consensus", true, t("Show consensus")), children: (
        <>
          <DatasetNumberControl label={t("Consensus threshold")} value={config("consensus", "consensus_threshold", 50)} min={0} max={100} step={5} suffix="%" onChange={(value) => update("consensus", "consensus_threshold", value)} />
          <DatasetToggleRow label={t("Ignore gaps")} checked={flag("consensus", "ignore_gaps", false)} onChange={(checked) => update("consensus", "ignore_gaps", checked)} />
          <DatasetToggleRow label={t("Show conservation graph")} checked={flag("consensus", "show_conservation", true)} onChange={(checked) => update("consensus", "show_conservation", checked)} />
          <DatasetToggleRow label={t("Color graph by conservation")} disabled={!flag("consensus", "show_conservation", true)} checked={flag("consensus", "conservation_colors", false)} onChange={(checked) => update("consensus", "conservation_colors", checked)} />
        </>
      )
    }
  );
}
