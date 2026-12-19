import { Switch } from "antd";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TipSearch } from "./TipSearch.jsx";
import { TreeList } from "./TreeList.jsx";
import { DatasetList } from "./DatasetList.jsx";
import { LegendList } from "./LegendList.jsx";
import { useAppContext } from "../AppContext.js";
import { usePanelResize } from "../../ui/usePanelResize.js";
import { readSidebarCollapsed, writeSidebarCollapsed } from "../../state/preferences.js";

// The left sidebar: project, leaf search, trees, datasets, legends and notes. The button beside
// Project folds it to a thin strip with only that button (remembered between sessions).
export function Sidebar() {
  const { currentFileName, notes, setNotes, setSettings, settings, t } = useAppContext();
  const resize = usePanelResize("sidebar");
  const asideRef = useRef(null);
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const toggleLabel = collapsed ? t("Expand sidebar") : t("Collapse sidebar");

  // The grid column of the sidebar follows (styles.css, `.app.sidebar-collapsed`).
  useEffect(() => {
    asideRef.current?.closest(".app")?.classList.toggle("sidebar-collapsed", collapsed);
  }, [collapsed]);

  function toggleCollapsed() {
    setCollapsed(!collapsed);
    writeSidebarCollapsed(!collapsed);
  }

  const toggleButton = (
    <button type="button" className="sidebar-collapse-button" aria-label={toggleLabel} title={toggleLabel} aria-expanded={!collapsed} onClick={toggleCollapsed}>
      {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
    </button>
  );

  return (
    <>
    <aside className={`sidebar${collapsed ? " is-collapsed" : ""}`} ref={asideRef}>
      {collapsed ? toggleButton : (
        <>
          <div className="sidebar-project">
            <div>
              <strong>{t("Project")}</strong>
              <span>{currentFileName || "untitled.toml"}</span>
            </div>
            {toggleButton}
          </div>
          <TipSearch />
          <TreeList />
          <DatasetList />
          <LegendList />
          <section className="sidebar-section sidebar-section--notes">
            <div className="sidebar-section-title">
              <ChevronDown size={14} />
              <h2>{t("Notes")}</h2>
              <Switch
                className="notes-canvas-switch"
                size="small"
                checked={Boolean(settings.showNotes)}
                title={t("Show notes on the canvas")}
                aria-label={t("Show notes on the canvas")}
                onChange={(showNotes) => setSettings((value) => ({ ...value, showNotes }))}
              />
            </div>
            <textarea
              className="notes-editor"
              value={notes}
              placeholder={t("Write project notes...")}
              rows={3}
              onChange={(event) => setNotes(event.target.value)}
            />
          </section>
        </>
        )}
    </aside>
    {/* A grid item of .app over the sidebar's right edge, so it does not scroll with the sidebar. It is
        kept (hidden) while the sidebar is folded, so the saved width is applied for when it opens. */}
    <div
      ref={resize.handleRef}
      hidden={collapsed}
      className="panel-resize-handle sidebar-resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={t("Resize panel")}
      title={t("Drag to resize the panel; double-click to reset its width")}
      tabIndex={0}
      {...resize.handleProps}
    />
    </>
  );
}
