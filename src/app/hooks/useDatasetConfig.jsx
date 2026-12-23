import { Checkbox, Modal } from "antd";
import { useState } from "react";
import { barColorPalette, binaryColorPalette } from "../../datasets/config.js";
import { datasetEditableText } from "../../datasets/editing.js";
import { geneColor } from "../../datasets/geneOrder.js";
import { datasetElementSetting, setDatasetElementSetting } from "../../datasets/elementSettings.js";
import { readSkipDatasetElementWarning, writeSkipDatasetElementWarning } from "../../state/preferences.js";
import { useLanguage } from "../../i18n.jsx";

// Changing a dataset's settings from the panel.
export function useDatasetConfig({ datasets, setStatus, updateEditor }) {
  const { t } = useLanguage();
  const [datasetElementModeById, setDatasetElementModeById] = useState({});

  const [skipDatasetElementWarning, setSkipDatasetElementWarning] = useState(readSkipDatasetElementWarning);

  function updateDatasetConfig(datasetId, section, patch) {
    const current = datasets.find((dataset) => dataset.id === datasetId);
    if (!current) return;
    const [settingKey, settingValue] = Object.entries(patch)[0] || [];
    const elementSetting = datasetElementSetting(current, section, settingKey);
    const overwriteAll = datasetElementModeById[datasetId] !== "defaults";
    const applyChange = () => {
      const nextRows = elementSetting && overwriteAll
        ? setDatasetElementSetting(current.rows || [], elementSetting, settingValue)
        : current.rows;
      const nextSection = { ...(current.config?.[section] || {}) };
      Object.entries(patch).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") delete nextSection[key];
        else nextSection[key] = value;
      });
      const nextConfig = { ...(current.config || {}), [section]: nextSection };
      const nextName = section === "general" && Object.hasOwn(patch, "name")
        ? String(patch.name || "").trim()
        : current.name;
      if (!nextName) return;
      const nextDatasetBase = {
        ...current,
        name: nextName,
        config: nextConfig,
        rows: nextRows,
        color: current.type === "HEATMAP"
          ? nextConfig.cell?.color_max || current.color
          : current.type === "BAR"
            ? barColorPalette(nextConfig.bar)[0] || current.color
            : current.type === "BINARY"
              ? binaryColorPalette(nextConfig.symbol)[0] || current.color
              : current.type === "GENE_ORDER" && nextRows?.length
                ? geneColor({ rows: nextRows, config: nextConfig }, nextRows[0].gene)
                : current.color,
        sourceContent: null
      };
      const nextDataset = {
        ...nextDatasetBase,
        sourceContent: datasetEditableText(nextDatasetBase)
      };
      // The rows are matched to the tree afresh (datasets/effects.js), so new defaults show at once.
      updateEditor((present) => ({
        ...present,
        datasets: present.datasets.map((dataset) => dataset.id === datasetId ? nextDataset : dataset)
      }));
      setStatus(t("Updated dataset {name}", { name: nextName }));
    };
    if (elementSetting && overwriteAll && !skipDatasetElementWarning && current.rows?.length && !Object.is(current.config?.[section]?.[settingKey], settingValue)) {
      let skipFutureWarnings = false;
      Modal.confirm({
        title: t("Apply setting to all dataset elements?"),
        content: (
          <div>
            <p>{t("Changing {setting} will replace that setting for all {count} elements in {name}. Continue?", { setting: t(elementSetting.label), count: current.rows.length, name: current.name })}</p>
            <Checkbox onChange={(event) => { skipFutureWarnings = event.target.checked; }}>{t("Don't ask again")}</Checkbox>
          </div>
        ),
        okText: t("Apply to all"),
        cancelText: t("Cancel"),
        onOk: () => {
          applyChange();
          if (skipFutureWarnings) {
            setSkipDatasetElementWarning(true);
            writeSkipDatasetElementWarning(true);
          }
        }
      });
      return;
    }
    applyChange();
  }

  return { datasetElementModeById, setDatasetElementModeById, updateDatasetConfig };
}
