import { ChevronDown } from "lucide-react";
import { TipSearch } from "./TipSearch.jsx";
import { TreeList } from "./TreeList.jsx";
import { DatasetList } from "./DatasetList.jsx";
import { useAppContext } from "../AppContext.js";

// The left sidebar: project, leaf search, trees, datasets and notes.
export function Sidebar() {
  const { currentFileName, notes, setNotes } = useAppContext();
  return (
    <aside className="sidebar">
      <div className="sidebar-project">
        <div>
          <strong>Project</strong>
          <span>{currentFileName || "untitled.toml"}</span>
        </div>
      </div>
      <TipSearch />
      <TreeList />
      <DatasetList />
      <section className="sidebar-section sidebar-section--notes">
        <div className="sidebar-section-title">
          <ChevronDown size={14} />
          <h2>Notes</h2>
        </div>
        <textarea
          className="notes-editor"
          value={notes}
          placeholder="Write project notes..."
          rows={3}
          onChange={(event) => setNotes(event.target.value)}
        />
      </section>
    </aside>
  );
}
