import { ChevronDown } from "lucide-react";
import { emptyTreeStats } from "../../model/tree.js";
import { useAppContext } from "../AppContext.js";

// The trees in the current file.
export function TreeList() {
  const { activeTreeId, currentFileTrees, treeSummaryById, updateEditor } = useAppContext();
  return (
    <section className="sidebar-section sidebar-section--trees">
      <div className="sidebar-section-title">
        <ChevronDown size={14} />
        <h2>Trees</h2>
      </div>
      <div className="sidebar-list tree-list">
        {currentFileTrees.length === 0 && (
          <div className="dataset-empty">No trees imported</div>
        )}
        {currentFileTrees.map((tab, index) => {
          const summary = treeSummaryById.get(tab.id) || emptyTreeStats;
          const isActive = tab.id === activeTreeId;
          return (
            <button
              key={tab.id}
              type="button"
              className={`sidebar-row tree-row ${isActive ? "active" : ""}`}
              onClick={() => updateEditor(
                (present) => ({ ...present, activeTreeId: tab.id }),
                { preserveDirty: true }
              )}
              title={tab.source}
            >
              <span className="sidebar-row-copy">
                <strong>{tab.name || `Tree ${index + 1}`}</strong>
                <small>{summary.leaves.toLocaleString()} tips · Newick</small>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
