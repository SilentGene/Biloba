import { openSheet } from "../dialogs/openSheet.js";
import {
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2
} from "lucide-react";
import { useRef } from "react";
import { useAppContext } from "../AppContext.js";
import { datasetShownInLayout } from "../../datasets/tracks.js";
import { useLanguage } from "../../i18n.jsx";

// The datasets of the current file: show/hide, reorder, delete, edit.
export function DatasetList() {
  const { t } = useLanguage();
  const context = useAppContext();
  function editSheet(dataset) {
    context.selectDatasetForEditing(dataset);
    openSheet(context, dataset);
  }
  const {
    datasetDropTarget,
    datasets,
    deleteDataset,
    draggedDatasetId,
    finishDatasetDrag,
    moveDataset,
    moveDatasetByOffset,
    selectedDataset,
    setDatasetDropTarget,
    setDraggedDatasetId,
    settings,
    toggleDatasetVisibility
  } = context;

  // Reordering by mouse uses pointer events (the window's native file drop
  // disables the webview's own drag and drop).
  const reorderRef = useRef(null);

  function dropTargetAt(event, sourceId) {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-dataset-id]");
    const id = row?.dataset.datasetId;
    if (!row || !id || id === sourceId) return null;
    const bounds = row.getBoundingClientRect();
    return { id, position: event.clientY < bounds.top + bounds.height / 2 ? "before" : "after" };
  }

  function startReorder(event, datasetId) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    reorderRef.current = { id: datasetId, target: null };
    setDraggedDatasetId(datasetId);
  }

  function updateReorder(event) {
    const state = reorderRef.current;
    if (!state) return;
    state.target = dropTargetAt(event, state.id);
    setDatasetDropTarget(state.target);
  }

  function endReorder(event) {
    const state = reorderRef.current;
    if (!state) return;
    reorderRef.current = null;
    const target = dropTargetAt(event, state.id);
    if (target) moveDataset(state.id, target.id, target.position);
    finishDatasetDrag();
  }

  function cancelReorder() {
    reorderRef.current = null;
    finishDatasetDrag();
  }

  return (
    <section className={`sidebar-section sidebar-section--datasets ${datasets.length === 0 ? "sidebar-section--empty" : ""}`}>
      <div className="sidebar-section-title">
        <ChevronDown size={14} />
        <h2>{t("Datasets")}</h2>
        <button type="button" aria-label={t("New dataset")} title={t("New dataset")} onClick={() => openSheet(context)}>
          <Plus size={15} />
        </button>
      </div>
      <div className="sidebar-list dataset-list">
        {datasets.length === 0 && (
          <div className="dataset-empty">{t("No datasets imported")}</div>
        )}
        {datasets.map((dataset) => {
          const layoutDisabled = !datasetShownInLayout(dataset, settings.layout);
          const visibilityTitle = layoutDisabled
            ? dataset.type === "GENE_ORDER" ? t("Gene order is shown only in the Rectangular layout.")
            : dataset.type === "MSA" ? t("Alignments are shown only in the Rectangular layout") : t("Dataset is hidden in Unrooted layout")
            : dataset.enabled ? t("Hide dataset") : t("Show dataset");
          const handleVisibilityToggle = (event) => {
            event.stopPropagation();
            if (layoutDisabled) return;
            toggleDatasetVisibility(dataset.id);
          };
          return (
            <div
              key={dataset.id}
              className={`dataset-row-shell ${draggedDatasetId === dataset.id ? "dragging" : ""} ${datasetDropTarget?.id === dataset.id ? `drop-${datasetDropTarget.position}` : ""}`}
              data-dataset-id={dataset.id}
            >
              <span
                className="dataset-drag-handle"
                role="button"
                tabIndex={0}
                title={t("Drag to reorder {name}", { name: dataset.name })}
                aria-label={t("Drag to reorder {name}. Use arrow keys to move it.", { name: dataset.name })}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  event.stopPropagation();
                  moveDatasetByOffset(dataset.id, event.key === "ArrowUp" ? -1 : 1);
                }}
                onPointerDown={(event) => startReorder(event, dataset.id)}
                onPointerMove={updateReorder}
                onPointerUp={endReorder}
                onPointerCancel={cancelReorder}
              >
                <GripVertical size={16} aria-hidden="true" />
              </span>
              <div
                role="button"
                tabIndex={0}
                className={`sidebar-row dataset-row ${selectedDataset === dataset.id ? "active" : ""} ${dataset.enabled ? "" : "disabled"} ${layoutDisabled ? "layout-disabled" : ""}`}
                style={{ "--dataset-line-color": dataset.color }}
                onClick={() => editSheet(dataset)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  editSheet(dataset);
                }}
                title={t("Edit {name} in Dataset Editor", { name: dataset.name })}
              >
              <span className="sidebar-row-copy dataset-row-copy">
                <strong>{dataset.name}</strong>
                <small>{dataset.type} · {t("{count} values", { count: dataset.items || dataset.matched || 0 })}</small>
              </span>
              <span className="dataset-actions">
                <span
                  role="button"
                  tabIndex={layoutDisabled ? -1 : 0}
                  className={`dataset-icon-button ${layoutDisabled ? "dataset-icon-button--disabled" : ""}`}
                  title={visibilityTitle}
                  aria-label={visibilityTitle}
                  aria-disabled={layoutDisabled}
                  onClick={handleVisibilityToggle}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    handleVisibilityToggle(event);
                  }}
                >
                  {dataset.enabled ? <Eye size={15} /> : <EyeOff size={15} />}
                </span>
                <span
                  className="dataset-icon-button dataset-delete-button"
                  role="button"
                  tabIndex={0}
                  title={t("Delete dataset")}
                  aria-label={t("Delete dataset")}
                  onClick={(event) => {
                    event.stopPropagation();
                    deleteDataset(dataset.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    event.stopPropagation();
                    deleteDataset(dataset.id);
                  }}
                >
                  <Trash2 size={15} />
                </span>
              </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
