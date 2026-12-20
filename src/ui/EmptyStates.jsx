import { useRef, useState } from "react";
import { FileBracketT } from "./icons/FileBracketT.js";
import { FileTree } from "./icons/FileTree.js";
import { DropOverlay } from "./DropOverlay.jsx";
import { useLanguage } from "../i18n.jsx";

// Format names are the same in every language, so they are not translated.
// The tree formats are those useImportFiles.js opens as trees.
const treeFormats = ["Newick", "Nexus", "phyloXML", "NeXML", "phyJSON"];
const projectFormats = [".toml"];

// One of the two start actions, side by side: an icon, what it does and the formats it takes.
function StartAction({ icon, title, formats, onClick }) {
  return (
    <button type="button" className="start-action" onClick={onClick}>
      <span className="start-action-icon" aria-hidden="true">{icon}</span>
      <span className="start-action-title">{title}</span>
      <span className="start-action-formats">{formats.join(" ")}</span>
    </button>
  );
}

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

// The start page: the start actions and, under them in the same column, the recent files and
// collections (`library`: StartLibrary of app/layout/LibraryView.jsx).
export function EmptyWorkspace({ onImportTree, onOpenProject, library = null }) {
  const { t } = useLanguage();
  const { active, handlers } = useFileDragActive();
  return (
    <div className={`empty-workspace ${library ? "empty-workspace--library" : ""} ${active ? "dataset-drag-active" : ""}`} {...handlers}>
      <div className="empty-workspace-content">
        <img className="empty-workspace-logo" src="./logo-360px.png" alt="" />
        <div>
          <h1>{t("Open a tree to begin")}</h1>
          <p>{t("Import a phylogenetic tree or open a Biloba project file")}</p>
        </div>
        <div className="empty-workspace-actions">
          <StartAction
            icon={<FileTree size={19} strokeWidth={1.8} />}
            title={t("Import phylogenetic tree")}
            formats={treeFormats}
            onClick={onImportTree}
          />
          <StartAction
            icon={<FileBracketT size={19} strokeWidth={1.8} />}
            title={t("Open Biloba project")}
            formats={projectFormats}
            onClick={onOpenProject}
          />
        </div>
        {library}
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
