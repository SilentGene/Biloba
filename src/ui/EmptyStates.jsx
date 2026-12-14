import { useRef, useState } from "react";
import { FileJson, FolderOpen, Upload } from "lucide-react";
import { DropOverlay } from "./DropOverlay.jsx";
import { useLanguage } from "../i18n.jsx";

function hasDraggedFiles(event) {
  return [...(event.dataTransfer?.types || [])].includes("Files");
}

// Tracks files dragged over the start screen. The drop itself bubbles up to
// the app's drop handler, which opens the files.
function useFileDragActive() {
  const [active, setActive] = useState(false);
  const depthRef = useRef(0);
  return {
    active,
    handlers: {
      onDragEnter(event) {
        if (!hasDraggedFiles(event)) return;
        depthRef.current += 1;
        setActive(true);
      },
      onDragLeave(event) {
        if (!hasDraggedFiles(event)) return;
        depthRef.current = Math.max(0, depthRef.current - 1);
        if (depthRef.current === 0) setActive(false);
      },
      onDrop() {
        depthRef.current = 0;
        setActive(false);
      }
    }
  };
}

export function EmptyWorkspace({ onOpenLibrary, onImportTree, onOpenProject }) {
  const { t } = useLanguage();
  const { active, handlers } = useFileDragActive();
  return (
    <div className={`empty-workspace ${active ? "dataset-drag-active" : ""}`} {...handlers}>
      <div className="empty-workspace-content">
        <img className="empty-workspace-logo" src="./logo-360px.png" alt="" />
        <div>
          <h1>{t("Open a tree to begin")}</h1>
          <p>{t("Import a phylogenetic tree or open an existing Biloba project file")}</p>
        </div>
        <div className="empty-workspace-actions">
          {onOpenLibrary ? (
            <button type="button" onClick={onOpenLibrary}>
              <FolderOpen size={17} />
              <span>{t("Tree library")}</span>
            </button>
          ) : (
            <>
              <button type="button" onClick={onImportTree}>
                <Upload size={17} />
                <span>{t("Import phylogenetic tree")}</span>
              </button>
              <button type="button" onClick={onOpenProject}>
                <FileJson size={17} />
                <span>{t("Open Biloba Project (.toml)")}</span>
              </button>
            </>
          )}
        </div>
      </div>
      <DropOverlay
        active={active}
        title={t("Drop to open")}
        hint={t("Tree files and Biloba projects are accepted here")}
      />
    </div>
  );
}

export function TreeErrorState({ fileName, message }) {
  const { t } = useLanguage();
  return (
    <div className="empty-workspace" role="alert">
      <div className="empty-workspace-content">
        <div>
          <h1>{t("This tree could not be displayed")}</h1>
          <p>{fileName}: {message || t("The tree could not be read.")}</p>
          <p>{t("Fix the file and import it again, or close this tab.")}</p>
        </div>
      </div>
    </div>
  );
}
