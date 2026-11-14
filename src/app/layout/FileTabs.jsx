import { FileJson, LoaderCircle, Plus, X } from "lucide-react";
import { selectedTreeForFile } from "../../treeFiles.js";
import { useAppContext } from "../AppContext.js";

// One tab per open file.
export function FileTabs() {
  const {
    activeFile,
    activeTreeId,
    fileTabs,
    openFiles,
    requestCloseTreeTab,
    savingTreeIds,
    selectedTreeByFileRef,
    updateEditor
  } = useAppContext();
  return (
    <div className="tree-tabs" role="tablist" aria-label="Open tree files">
      {fileTabs.map((file) => {
        const tab = selectedTreeForFile(file, activeTreeId, selectedTreeByFileRef.current.get(file.id));
        const isActive = file.id === activeFile?.id;
        const isSaving = file.trees.some((tree) => savingTreeIds.has(tree.id));
        const isDirty = file.trees.some((tree) => tree.isDirty);
        const tabName = file.trees[0].fileName || file.trees[0].name;
        return (
          <button
            key={file.id}
            className={`tree-tab ${isActive ? "active" : ""}`}
            role="tab"
            aria-selected={isActive}
            onClick={() => updateEditor(
              (present) => ({ ...present, activeTreeId: tab.id }),
              { preserveDirty: true }
            )}
            title={tab.filePath || tab.source}
          >
            <FileJson size={14} />
            <span className="tab-label">{tabName}</span>
            <span className="tab-action-slot">
              {isSaving ? (
                <LoaderCircle className="tab-saving-icon" size={14} aria-label={`Saving ${tabName}`} />
              ) : (
                <>
                  {isDirty && <span className="tab-dot" title="Modified, not saved" aria-label="Modified, not saved" />}
                  <span
                    className="tab-close"
                    role="button"
                    tabIndex={0}
                    aria-label={`Close ${tabName}`}
                    title={`Close ${tabName}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      requestCloseTreeTab(tab.id);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      event.stopPropagation();
                      requestCloseTreeTab(tab.id);
                    }}
                  >
                    <X size={13} />
                  </span>
                </>
              )}
            </span>
          </button>
        );
      })}
      <button className="tree-tab-add" aria-label="Open another tree" title="Open another tree" onClick={openFiles}>
        <Plus size={16} />
      </button>
    </div>
  );
}
