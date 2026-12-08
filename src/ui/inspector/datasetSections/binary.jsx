import { AppearanceControlRow, FieldPair } from "../controls.jsx";
import { DatasetNumberControl, DatasetNumberInput, DatasetPaletteEditor, DatasetShapeEditor } from "../datasetControls.jsx";
import { binaryColorPalette, binarySymbolShapes } from "../../../datasets/config.js";

// Settings sections for a binary (presence/absence) dataset.
export function addBinarySections({ commonName, config, dataset, labelControls, marginControl, sections, update, t }) {
  if (dataset.type === "BINARY") {
    sections.push(
      { key: "general", label: t("General"), children: <div className="appearance-form">{commonName}{marginControl}</div> },
      {
        key: "symbol", label: t("Symbols"), children: (
          <div className="appearance-form">
            <AppearanceControlRow label={t("Shapes")}><DatasetShapeEditor values={binarySymbolShapes(dataset.config?.symbol)} onChange={(value) => update("symbol", "shape", value)} /></AppearanceControlRow>
            <FieldPair items={[
              { label: t("Size factor"), children: <DatasetNumberInput label={t("Size factor")} value={config("symbol", "size_factor", 1)} min={0.05} step={0.05} onChange={(value) => update("symbol", "size_factor", value)} /> },
              { label: t("Spacing factor"), children: <DatasetNumberInput label={t("Spacing factor")} value={config("symbol", "spacing_factor", 0.2)} min={0} step={0.05} onChange={(value) => update("symbol", "spacing_factor", value)} /> }
            ]} />
            <DatasetNumberControl label={t("Border width")} value={config("symbol", "border_width", 1)} min={0} step={0.5} suffix="px" onChange={(value) => update("symbol", "border_width", value)} />
            <AppearanceControlRow label={t("Color palette")}><DatasetPaletteEditor values={config("symbol", "color_palette", binaryColorPalette())} onChange={(value) => update("symbol", "color_palette", value)} /></AppearanceControlRow>
          </div>
        )
      },
      { key: "label", label: t("Labels"), children: labelControls() }
    );
  }
}
