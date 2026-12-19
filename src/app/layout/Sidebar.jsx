import { Switch } from "antd";
import { ChevronDown } from "lucide-react";
import { TipSearch } from "./TipSearch.jsx";
import { TreeList } from "./TreeList.jsx";
import { DatasetList } from "./DatasetList.jsx";
import { LegendList } from "./LegendList.jsx";
import { useAppContext } from "../AppContext.js";
import { usePanelResize } from "../../ui/usePanelResize.js";

// The left sidebar: project, leaf search, trees, datasets, legends and notes.
export function Sidebar() {
  const { currentFileName, notes, setNotes, setSettings, settings, t } = useAppContext();
  const resize = usePanelResize("sidebar");
  return (
    <>
    <aside className="sidebar">
      <div className="sidebar-project">
        <div>
          <strong>{t("Project")}</strong>
          <span>{currentFileName || "untitled.toml"}</span>
        </div>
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
    </aside>
    {/* A grid item of .app over the sidebar's right edge, so it does not scroll with the sidebar. */}
    <div
      ref={resize.handleRef}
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
