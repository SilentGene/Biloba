import { Checkbox, Select } from "antd";
import { AppearanceControlRow } from "../controls.jsx";
import {
  DatasetColorControl,
  DatasetNumberControl,
} from "../datasetControls.jsx";
import { geneStyle, geneColors } from "../../../datasets/geneOrder.js";
import { geneOutline } from "../../../render/scene/geneOrder.js";

export function addGeneSections({
  commonName,
  dataset,
  marginControl,
  sections,
  t,
  update,
}) {
  if (dataset.type !== "GENE_ORDER") return;
  const style = geneStyle(dataset),
    palette = geneColors(dataset);
  const change = (key) => (value) => update("gene", key, value);
  const options = [
    ["block", t("Block arrow")],
    ["swallowtail", t("Swallowtail arrow")],
    ["thin", t("Thin arrow")],
    ["none", t("No arrow")],
  ].map(([value, name]) => ({
    value,
    label: (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <svg width="32" height="16" aria-hidden="true">
          <polygon
            fill="#438377"
            stroke="#25493f"
            points={geneOutline(value, 1, 31, 8, 12)
              .map((p) => p.join(","))
              .join(" ")}
          />
        </svg>
        {name}
      </span>
    ),
  }));
  sections.push(
    {
      key: "general",
      label: t("General"),
      children: (
        <div className="appearance-form">
          {commonName}
          <AppearanceControlRow label={t("Arrow style")}>
            <Select
              aria-label={t("Arrow style")}
              popupMatchSelectWidth={false}
              style={{ width: "100%" }}
              options={options}
              value={style.shape}
              onChange={change("arrow_style")}
            />
          </AppearanceControlRow>
          <DatasetNumberControl
            label={t("Width")}
            min={120}
            max={6000}
            step={20}
            value={style.width}
            suffix="px"
            onChange={change("track_width")}
          />
          <DatasetNumberControl
            label={t("Height factor")}
            min={0.1}
            max={0.95}
            step={0.05}
            value={style.height}
            onChange={change("height_factor")}
          />
          <DatasetNumberControl
            label={t("Border width")}
            min={0}
            max={5}
            step={0.1}
            value={style.stroke}
            suffix="px"
            onChange={change("border_width")}
          />
          {marginControl}
          {[
            [t("Show distance axis") + " (bp)", "show_axis", style.axis],
            [t("Legend"), "show_legend", style.legend],
            [t("Show labels"), "show_labels", style.labels],
          ].map(([label, key, v]) => (
            <Checkbox
              key={key}
              checked={v}
              onChange={(e) => change(key)(e.target.checked)}
            >
              {label}
            </Checkbox>
          ))}
        </div>
      ),
    },
    {
      key: "colors",
      label: t("Color palette"),
      children: (
        <div className="appearance-form">
          {dataset.columns.map((name, i) => (
            <DatasetColorControl
              key={name}
              label={name}
              value={palette[i]}
              onChange={(value) =>
                change("color_palette")(
                  palette.map((v, j) => (i === j ? value : v)),
                )
              }
            />
          ))}
        </div>
      ),
    },
  );
}
