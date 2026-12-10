import { Tooltip } from "antd";
import { Fragment, useEffect } from "react";
import { AppearanceSectionReset, AppearanceSectionTitle } from "./controls.jsx";
import { colorToHex } from "../../utils/color.js";
import { MaskedIcon } from "../toolbar/controls.jsx";
import { useSectionNavigation } from "./useSectionNavigation.js";
import { createSectionResets } from "./sectionResets.js";
import { buildInspectorSections } from "./inspectorSections.jsx";
import { useLanguage } from "../../i18n.jsx";

const sectionKeys = ["layout", "tips", "branch", "node-labels", "node-symbol", "time-tree", "datasets", "legend"];

export function AppearancePanel({
  settings,
  setSettings,
  tipCount,
  nodeLabelRange,
  nodeLabelRanges,
  timeTree,
  dataset,
  datasets,
  scrollRequest,
  onDatasetConfigChange,
  datasetElementModeById,
  onDatasetElementModeChange,
  onSelectDataset,
  onOpenManualDatasetEditor,
  legends,
  selectedLegendId,
  onSelectLegend,
  onAddManualLegend,
  onAddInferredLegend,
  onAddDatasetText,
  onUpdateLegend,
  onDeleteLegend,
  onAlignLegends
}) {
  const { t } = useLanguage();
  const update = (patch) => setSettings((value) => ({ ...value, ...patch }));

  const { resetBranchLabels, resetBranches, resetLayout, resetNodeSymbols, resetTimeTree, resetTipLabels } = createSectionResets({ nodeLabelRange, nodeLabelRanges, update });

  const updateColor = (key) => (value) => update({ [key]: colorToHex(value, settings[key]) });

  const { sections } = buildInspectorSections({
    dataset, datasetElementModeById, datasets, legends, nodeLabelRange, nodeLabelRanges,
    onAddDatasetText, onAddInferredLegend, onAddManualLegend, onAlignLegends, onDatasetConfigChange,
    onDatasetElementModeChange, onDeleteLegend, onOpenManualDatasetEditor, onSelectDataset,
    onSelectLegend, onUpdateLegend, resetBranchLabels, resetBranches, resetLayout, resetNodeSymbols,
    resetTimeTree, resetTipLabels, scrollRequest, selectedLegendId, settings, t, timeTree, tipCount, update, updateColor
  });

  const navigation = useSectionNavigation(sectionKeys, { storageKey: "biloba.inspectorScrollTop" });

  // Other parts of the app (for example choosing a dataset in the sidebar) can ask for a section.
  const { scrollToSection } = navigation;

  useEffect(() => {
    if (!scrollRequest?.section) return undefined;
    // Wait a frame so a section that is opening (such as the chosen dataset) has its final height.
    const frame = requestAnimationFrame(() => {
      // A chosen dataset's or legend's own card, when the request names one.
      const [attribute, key, id] = scrollRequest.datasetId
        ? ["data-dataset-id", "datasetId", scrollRequest.datasetId]
        : ["data-legend-id", "legendId", scrollRequest.legendId];
      const item = id
        ? [...document.querySelectorAll(`.inspector [${attribute}]`)]
          .find((element) => element.dataset[key] === id)
          ?.closest(".ant-collapse-item")
        : null;
      scrollToSection(scrollRequest.section, { item });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollRequest, scrollToSection]);

  return (
    <aside className="inspector appearance-panel">
      <nav className="inspector-rail" aria-label={t("Panel sections")}>
        {sections.map((section) => (
          <Fragment key={section.key}>
            {/* Dividers before the Time Tree section and before the datasets. */}
            {(section.key === "time-tree" || section.key === "datasets") && <span className="inspector-rail-divider" aria-hidden="true" />}
            <Tooltip title={section.label} placement="left">
              <button
                type="button"
                className={`inspector-rail-button${navigation.activeKey === section.key ? " is-active" : ""}`}
                aria-label={section.label}
                aria-current={navigation.activeKey === section.key ? "true" : undefined}
                onClick={() => navigation.scrollToSection(section.key)}
              >
                {section.iconSrc ? <MaskedIcon className="inspector-rail-icon" src={section.iconSrc} /> : <section.Icon size={17} />}
              </button>
            </Tooltip>
          </Fragment>
        ))}
      </nav>
      <div className="inspector-scroll" ref={navigation.containerRef} onScroll={navigation.onScroll}>
        {sections.map((section) => (
          <section key={section.key} className="inspector-section" ref={navigation.sectionRef(section.key)} aria-label={section.label}>
            <header className={`inspector-section-header${navigation.flashKey === section.key ? " is-flashing" : ""}`}>
              <AppearanceSectionTitle label={section.label} iconSrc={section.iconSrc} checked={section.checked} onChange={section.onToggle} />
              {section.onReset && <AppearanceSectionReset label={section.label} onReset={section.onReset} />}
            </header>
            <div className="inspector-section-body">{section.content}</div>
          </section>
        ))}
        <div className="inspector-scroll-spacer" style={{ height: navigation.spacerHeight }} aria-hidden="true" />
      </div>
    </aside>
  );
}
