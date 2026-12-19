import { Tooltip } from "antd";
import { Fragment, useEffect, useRef, useState } from "react";
import { AppearanceSectionReset, AppearanceSectionTitle } from "./controls.jsx";
import { colorToHex } from "../../utils/color.js";
import { MaskedIcon } from "../toolbar/controls.jsx";
import { useSectionNavigation } from "./useSectionNavigation.js";
import { createSectionResets } from "./sectionResets.js";
import { buildInspectorSections } from "./inspectorSections.jsx";
import { useLanguage } from "../../i18n.jsx";
import { usePanelResize } from "../usePanelResize.js";
import { readInspectorCollapsed, writeInspectorCollapsed } from "../../state/preferences.js";

const sectionKeys = ["layout", "tips", "branch", "node-labels", "node-symbol", "time-tree"];

export function AppearancePanel({
  settings,
  setSettings,
  tipCount,
  nodeLabelRange,
  nodeLabelRanges,
  timeTree,
  onAddDatasetText
}) {
  const { t } = useLanguage();
  const resize = usePanelResize("inspector");
  const panelRef = useRef(null);
  // Clicking the chosen section's icon again hides the sections and leaves the rail, with names.
  const [collapsed, setCollapsed] = useState(readInspectorCollapsed);
  const update = (patch) => setSettings((value) => ({ ...value, ...patch }));

  const { resetBranchLabels, resetBranches, resetLayout, resetNodeSymbols, resetTimeTree, resetTipLabels } = createSectionResets({ nodeLabelRange, nodeLabelRanges, update });

  const updateColor = (key) => (value) => update({ [key]: colorToHex(value, settings[key]) });

  const { sections } = buildInspectorSections({
    nodeLabelRange, nodeLabelRanges, onAddDatasetText, resetBranchLabels, resetBranches, resetLayout,
    resetNodeSymbols, resetTimeTree, resetTipLabels, settings, t, timeTree, tipCount, update, updateColor
  });

  const navigation = useSectionNavigation(sectionKeys, { storageKey: "biloba.inspectorScrollTop" });

  const { scrollToSection } = navigation;

  function changeCollapsed(value) {
    setCollapsed(value);
    writeInspectorCollapsed(value);
  }

  // The grid column of the panel follows (styles.css, `.app.inspector-collapsed`).
  useEffect(() => {
    panelRef.current?.closest(".app")?.classList.toggle("inspector-collapsed", collapsed);
  }, [collapsed]);

  function chooseSection(key) {
    if (!collapsed && navigation.activeKey === key) {
      changeCollapsed(true);
      return;
    }
    if (!collapsed) {
      scrollToSection(key);
      return;
    }
    changeCollapsed(false);
    // The sections are laid out again first.
    requestAnimationFrame(() => scrollToSection(key));
  }

  return (
    <aside className={`inspector appearance-panel${collapsed ? " is-collapsed" : ""}`} ref={panelRef}>
      <div
        ref={resize.handleRef}
        hidden={collapsed}
        className="panel-resize-handle inspector-resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label={t("Resize panel")}
        title={t("Drag to resize the panel; double-click to reset its width")}
        tabIndex={0}
        {...resize.handleProps}
      />
      <nav className="inspector-rail" aria-label={t("Panel sections")}>
        {sections.map((section) => (
          <Fragment key={section.key}>
            {/* A divider before the Time Tree section. */}
            {section.key === "time-tree" && <span className="inspector-rail-divider" aria-hidden="true" />}
            <Tooltip title={collapsed ? null : section.label} placement="left">
              <button
                type="button"
                className={`inspector-rail-button${navigation.activeKey === section.key ? " is-active" : ""}`}
                aria-label={section.label}
                aria-current={navigation.activeKey === section.key ? "true" : undefined}
                aria-expanded={navigation.activeKey === section.key ? !collapsed : undefined}
                onClick={() => chooseSection(section.key)}
              >
                {section.iconSrc ? <MaskedIcon className="inspector-rail-icon" src={section.iconSrc} /> : <section.Icon size={17} />}
                {collapsed && <span className="inspector-rail-label">{section.label}</span>}
              </button>
            </Tooltip>
          </Fragment>
        ))}
      </nav>
      <div className="inspector-scroll" ref={navigation.containerRef} onScroll={navigation.onScroll} hidden={collapsed}>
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
