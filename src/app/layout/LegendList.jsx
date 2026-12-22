import { Dropdown } from "antd";
import { ChevronDown, Eye, EyeOff, Plus } from "lucide-react";
import { useState } from "react";
import { useAppContext } from "../AppContext.js";
import { LegendInferenceDialog } from "../../ui/inspector/legendControls.jsx";
import { PencilSparkles } from "../../ui/icons/PencilSparkles.js";
import { useLanguage } from "../../i18n.jsx";

// The legend groups of the current file, like the dataset list: add (inferred from a dataset or
// the branch label symbols of support values, or by hand), show/hide, open one's settings (where it is deleted).
export function LegendList() {
  const { t } = useLanguage();
  const {
    addInferredLegend, addManualLegend, addSupportLegend, datasets, legends, selectLegendForEditing,
    selectedDataset, selectedLegendId, settingsLegendId, supportLegend, toggleLegendVisibility
  } = useAppContext();
  const [inferenceOpen, setInferenceOpen] = useState(false);

  const canInfer = datasets.length > 0 || Boolean(supportLegend);

  const addItems = [
    { key: "infer", icon: <PencilSparkles size={14} />, label: t("Auto-infer"), disabled: !canInfer, title: canInfer ? t("Choose a dataset to infer from") : t("Import a dataset first") },
    { key: "manual", icon: <Plus size={14} />, label: t("Manually") }
  ];
  const chooseAdd = ({ key }) => {
    if (key === "infer") setInferenceOpen(true);
    else addManualLegend();
  };

  return (
    <section className={`sidebar-section sidebar-section--legends ${legends.length === 0 ? "sidebar-section--empty" : ""}`}>
      <div className="sidebar-section-title">
        <ChevronDown size={14} />
        <h2>{t("Legends")}</h2>
        <Dropdown menu={{ items: addItems, onClick: chooseAdd }} trigger={["click"]} placement="bottomRight">
          <button type="button" aria-label={t("Add legend")} title={t("Add legend")}>
            <Plus size={15} />
          </button>
        </Dropdown>
      </div>
      <div className="sidebar-list dataset-list legend-list">
        {legends.length === 0 && <div className="dataset-empty">{t("No legends added")}</div>}
        {legends.map((legend) => {
          const open = () => selectLegendForEditing(legend.id);
          const toggle = (event) => {
            event.stopPropagation();
            toggleLegendVisibility(legend.id);
          };
          const shown = legend.enabled !== false;
          const visibilityTitle = shown ? t("Hide legend") : t("Show legend");
          const active = legend.id === (settingsLegendId || selectedLegendId);
          return (
            <div key={legend.id} className="legend-row-shell" data-legend-id={legend.id}>
              <div
                role="button"
                tabIndex={0}
                className={`sidebar-row dataset-row legend-row ${active ? "active" : ""} ${shown ? "" : "disabled"}`}
                style={{ "--dataset-line-color": legend.entries[0]?.fillColor || undefined }}
                onClick={open}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  open();
                }}
                title={t("Edit the settings of {name}", { name: legend.title })}
              >
                <span className="sidebar-row-copy dataset-row-copy">
                  <strong>{legend.title}</strong>
                  <small>{t("{count} categories", { count: legend.entries.length })}</small>
                </span>
                <span className="dataset-actions">
                  <span
                    className="dataset-icon-button"
                    role="button"
                    tabIndex={0}
                    title={visibilityTitle}
                    aria-label={visibilityTitle}
                    onClick={toggle}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      toggle(event);
                    }}
                  >
                    {shown ? <Eye size={15} /> : <EyeOff size={15} />}
                  </span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <LegendInferenceDialog
        open={inferenceOpen}
        datasets={datasets}
        supportLegend={supportLegend}
        preferredDatasetId={selectedDataset}
        onCancel={() => setInferenceOpen(false)}
        onConfirm={(datasetId) => {
          setInferenceOpen(false);
          addInferredLegend(datasetId);
        }}
        onConfirmSupport={() => {
          setInferenceOpen(false);
          addSupportLegend();
        }}
      />
    </section>
  );
}
