import { EmptyWorkspace, TreeErrorState } from "../../ui/EmptyStates.jsx";
import { FileTabs } from "./FileTabs.jsx";
import { CanvasAlert } from "./CanvasAlert.jsx";
import { ReplacePopover } from "./ReplacePopover.jsx";
import { TreeCanvasHost } from "./TreeCanvasHost.jsx";
import { useAppContext } from "../AppContext.js";

// File tabs and the canvas area with its alerts and the replace popover.
export function Workspace() {
  const {
    activeTree,
    canvasAlert,
    currentFileName,
    displayTree,
    library,
    openFiles,
    openFilesAs,
    replacePopoverVisible,
    treeError
  } = useAppContext();
  return (
    <section className="workspace">
      <FileTabs />
      {canvasAlert && (
        <CanvasAlert />
      )}
      {replacePopoverVisible && (
        <ReplacePopover />
      )}
      {displayTree ? (
        <TreeCanvasHost />
      ) : activeTree ? (
        <TreeErrorState fileName={currentFileName} message={treeError} />
      ) : (
        <EmptyWorkspace
          onOpenLibrary={library.enabled ? openFiles : null}
          onImportTree={openFiles}
          onOpenProject={() => openFilesAs("project")}
        />
      )}
    </section>
  );
}
