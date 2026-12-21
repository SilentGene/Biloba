import { ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { emptyTreeStats } from "../../model/tree.js";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// At most this many other trees are shown at once; the list scrolls for more.
const visibleOtherTrees = 4;

// The trees of the current file. Shown only when the file has more than one: the tree on the
// canvas, and a button that lists the others to switch to.
export function TreeList() {
  const { t } = useLanguage();
  const { activeTreeId, currentFileTrees, treeSummaryById, updateEditor } = useAppContext();
  const [open, setOpen] = useState(false);
  const listRef = useRef(null);
  const fileKey = currentFileTrees.map((tab) => tab.id).join(",");
  // Another file closes the list.
  useEffect(() => setOpen(false), [fileKey]);
  // The list is as tall as its first rows, measured, since a row's height follows the font.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!open || !list) return;
    const rows = [...list.children].slice(0, visibleOtherTrees);
    if (rows.length < visibleOtherTrees || list.children.length === visibleOtherTrees) {
      list.style.maxHeight = "";
      return;
    }
    const top = rows[0].getBoundingClientRect().top;
    list.style.maxHeight = `${rows.at(-1).getBoundingClientRect().bottom - top}px`;
  }, [open, fileKey]);

  if (currentFileTrees.length < 2) return null;

  const activeIndex = Math.max(0, currentFileTrees.findIndex((tab) => tab.id === activeTreeId));
  const others = currentFileTrees
    .map((tab, index) => ({ tab, index }))
    .filter(({ index }) => index !== activeIndex);

  const choose = (tab) => {
    setOpen(false);
    updateEditor((present) => ({ ...present, activeTreeId: tab.id }), { preserveDirty: true });
  };

  const rowCopy = (tab, index) => {
    const summary = treeSummaryById.get(tab.id) || emptyTreeStats;
    return (
      <span className="sidebar-row-copy">
        <strong>{tab.name || t("Tree {number}", { number: index + 1 })}</strong>
        <small>{t("{count} leaves", { count: summary.leaves.toLocaleString() })} · Newick</small>
      </span>
    );
  };

  const activeTab = currentFileTrees[activeIndex];
  const toggleLabel = open ? t("Hide the other trees") : t("Show the other trees");

  return (
    <section className="sidebar-section sidebar-section--trees">
      <div className="sidebar-section-title">
        <ChevronDown size={14} />
        <h2>{t("Trees")}</h2>
      </div>
      <div className="tree-current">
        <button
          type="button"
          className="sidebar-row tree-row active"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          title={activeTab.source}
        >
          {rowCopy(activeTab, activeIndex)}
        </button>
        <button
          type="button"
          className={`tree-switch-toggle${open ? " is-open" : ""}`}
          onClick={() => setOpen((value) => !value)}
          aria-label={toggleLabel}
          aria-expanded={open}
          title={toggleLabel}
        >
          <ChevronDown size={15} />
        </button>
      </div>
      {open && (
        <div className="sidebar-list tree-list tree-switch-list" ref={listRef}>
          {others.map(({ tab, index }) => (
            <button key={tab.id} type="button" className="sidebar-row tree-row" onClick={() => choose(tab)} title={tab.source}>
              {rowCopy(tab, index)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
