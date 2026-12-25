import { Select } from "antd";
import { AppearanceControlRow, CompactRow } from "../controls.jsx";
import { DatasetColumnStyles, DatasetNumberControl, DatasetNumberInput, DatasetSwatch, DatasetToggleRow } from "../datasetControls.jsx";
import { geneColorMap, geneNames, geneOrderDefaults, geneOutline, geneStyle, namedGeneColors } from "../../../datasets/geneOrder.js";
import { msg } from "../../../i18n.jsx";

const shapeLabels = [
  ["block_arrow", msg("Block arrow")],
  ["arrow", msg("Arrow")],
  ["swallowtail", msg("Swallowtail")],
  ["triangle", msg("Triangle")],
  ["rectangle", msg("Rectangle")]
];

// A gene of each shape before its name.
function GeneShapeOption({ shape, label }) {
  return (
    <span className="gene-shape-option">
      <svg width="20" height="10" viewBox="0 0 24 12" aria-hidden="true">
        <polygon fill="currentColor" points={geneOutline(shape, 1, 23, 6, 10, 1).map((point) => point.join(",")).join(" ")} />
      </svg>
      {label}
    </span>
  );
}

// Settings of a gene order dataset: the gene the clusters are lined up by, the shape and color of
// the genes, the gene names, and the line and axis of each cluster.
export function addGeneOrderSections({ config, dataset, flag, marginControl, sections, showToggle, update, t }) {
  if (dataset.type !== "GENE_ORDER") return;
  const defaults = geneOrderDefaults;
  const genes = geneNames(dataset);
  const palette = [...geneColorMap(dataset).values()];
  const anchor = String(config("gene", "anchor", "") || "");
  const showAxis = flag("axis", "show_axis", false);
  const autoColor = flag("label", "label_color_auto", true);
  // Only the changed gene is written; the others keep following the palette.
  const changeColors = (colors) => {
    const changed = genes.findIndex((_, index) => colors[index] !== palette[index]);
    if (changed >= 0) update("gene", "gene_colors", { ...namedGeneColors(dataset), [genes[changed]]: colors[changed] });
  };
  sections.push(
    {
      key: "general", label: t("General"), children: (
        <>
          <DatasetNumberControl label={t("Width")} value={config("gene", "track_width", defaults.track_width)} min={20} max={10000} step={20} suffix="px" onChange={(value) => update("gene", "track_width", value)} />
          {marginControl}
          <AppearanceControlRow label={t("Anchor gene")}>
            <Select
              allowClear
              showSearch
              placeholder={t("None")}
              value={anchor || undefined}
              options={genes.map((gene) => ({ value: gene, label: gene }))}
              onChange={(value) => update("gene", "anchor", value)}
            />
          </AppearanceControlRow>
        </>
      )
    },
    {
      key: "gene", label: t("Genes"), children: (
        <>
          <AppearanceControlRow label={t("Shape")}>
            <Select
              popupMatchSelectWidth={false}
              value={geneStyle(dataset).shape}
              options={shapeLabels.map(([shape, label]) => ({ value: shape, label: <GeneShapeOption shape={shape} label={t(label)} /> }))}
              onChange={(value) => update("gene", "shape", value)}
            />
          </AppearanceControlRow>
          <DatasetNumberControl label={t("Height factor")} value={config("gene", "height_factor", defaults.height_factor)} min={0.05} max={10} step={0.05} onChange={(value) => update("gene", "height_factor", value)} />
          <DatasetToggleRow label={t("Separate overlapping genes")} checked={flag("gene", "split_overlaps", false)} onChange={(checked) => update("gene", "split_overlaps", checked)} />
          <CompactRow label={t("Border")}>
            <DatasetNumberInput label={t("Border width")} value={config("gene", "border_width", defaults.border_width)} min={0} step={0.5} suffix="px" onChange={(value) => update("gene", "border_width", value)} />
            <DatasetSwatch label={t("Border color")} outline value={config("gene", "border_color", defaults.border_color)} onChange={(value) => update("gene", "border_color", value)} />
          </CompactRow>
        </>
      )
    },
    {
      key: "label", label: t("Gene names"), toggle: showToggle("label", "show_labels", true, t("Show gene names")), children: (
        <>
          <CompactRow label={t("Text")}>
            <DatasetNumberInput label={t("Font size")} value={config("label", "label_font_size", defaults.label_font_size)} min={1} max={200} suffix="px" onChange={(value) => update("label", "label_font_size", value)} />
            <DatasetSwatch label={t("Color")} value={config("label", "label_color", defaults.label_color)} onChange={(value) => update("label", "label_color", value)} />
          </CompactRow>
          <DatasetToggleRow label={t("Automatic text color")} checked={autoColor} onChange={(checked) => update("label", "label_color_auto", checked)} />
        </>
      )
    },
    {
      key: "colors", label: t("Colors"), children: <DatasetColumnStyles columns={genes} palette={palette} onPaletteChange={changeColors} />
    },
    {
      key: "line", label: t("Center line"), toggle: showToggle("line", "show_midline", true, t("Show center line")), children: (
        <CompactRow label={t("Line")}>
          <DatasetNumberInput label={t("Line width")} value={config("line", "midline_width", defaults.midline_width)} min={0} step={0.5} suffix="px" onChange={(value) => update("line", "midline_width", value)} />
          <DatasetSwatch label={t("Color")} value={config("line", "midline_color", defaults.midline_color)} onChange={(value) => update("line", "midline_color", value)} />
        </CompactRow>
      )
    },
    {
      key: "axis", label: t("Axis and scale"), children: (
        <>
          <DatasetToggleRow label={t("X axis for each cluster")} checked={showAxis} onChange={(checked) => update("axis", "show_axis", checked)} />
          {showAxis && <DatasetNumberControl label={t("Axis font size")} value={config("axis", "axis_font_size", defaults.axis_font_size)} min={1} max={100} suffix="px" onChange={(value) => update("axis", "axis_font_size", value)} />}
          <DatasetToggleRow label={t("Show scale bar")} checked={flag("axis", "show_scale", true)} onChange={(checked) => update("axis", "show_scale", checked)} />
        </>
      )
    }
  );
}
