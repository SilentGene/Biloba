import { AppearanceControlRow } from "../controls.jsx";
import { DatasetColumnStyles, DatasetNumberControl, DatasetPaletteEditor, DatasetShapeEditor } from "../datasetControls.jsx";
import { binaryColorPalette, binarySymbolShapes } from "../../../datasets/config.js";

// Settings of a binary (presence/absence) dataset: where it goes, the symbols, the shape and color
// of each column, and the labels.
export function addBinarySections({ config, dataset, labelSection, marginControl, sections, update, t }) {
  if (dataset.type !== "BINARY") return;
  const shapes = binarySymbolShapes(dataset.config?.symbol);
  const palette = binaryColorPalette(dataset.config?.symbol);
  sections.push(
    { key: "general", label: t("General"), children: marginControl },
    {
      key: "symbol", label: t("Symbols"), children: (
        <>
          <DatasetNumberControl label={t("Size factor")} value={config("symbol", "size_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("symbol", "size_factor", value)} />
          <DatasetNumberControl label={t("Spacing factor")} value={config("symbol", "spacing_factor", 0.2)} min={0} step={0.05} onChange={(value) => update("symbol", "spacing_factor", value)} />
          <DatasetNumberControl label={t("Border width")} value={config("symbol", "border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("symbol", "border_width", value)} />
        </>
      )
    },
    {
      key: "columns", label: t("Columns"), children: dataset.columns?.length ? (
        <DatasetColumnStyles
          columns={dataset.columns}
          palette={palette}
          onPaletteChange={(value) => update("symbol", "color_palette", value)}
          shapes={shapes.length ? shapes : ["square"]}
          onShapesChange={(value) => update("symbol", "shape", value)}
        />
      ) : (
        <>
          <AppearanceControlRow label={t("Shapes")}><DatasetShapeEditor values={shapes} onChange={(value) => update("symbol", "shape", value)} /></AppearanceControlRow>
          <DatasetPaletteEditor values={palette} onChange={(value) => update("symbol", "color_palette", value)} />
        </>
      )
    },
    labelSection()
  );
}
