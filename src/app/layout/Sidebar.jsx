import { Switch } from "antd";
import { ChevronDown } from "lucide-react";
import { TipSearch } from "./TipSearch.jsx";
import { TreeList } from "./TreeList.jsx";
import { DatasetList } from "./DatasetList.jsx";
import { useAppContext } from "../AppContext.js";

// The left sidebar: project, leaf search, trees, datasets and notes.
export function Sidebar() {
  const { currentFileName, notes, setNotes, setSettings, settings, t } = useAppContext();
  return (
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
  );
}
