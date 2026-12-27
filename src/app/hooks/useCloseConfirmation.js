import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useRef, useState } from "react";

// Asking before a file or the window closes with unsaved changes.
export function useCloseConfirmation({
  activeFileId, activeTree, closeTreeTab, fileTabs, saveCurrentFile, saveProject, treeTabs,
  updateEditor
}) {
  const [closeRequest, setCloseRequest] = useState(null);

  const dirtyFileNames = fileTabs
    .filter((file) => file.trees.some((tree) => tree.isDirty))
    .map((file) => file.trees[0].fileName || file.trees[0].name);

  const dirtyFileNamesRef = useRef([]);

  dirtyFileNamesRef.current = dirtyFileNames;

  function fileIdOfTab(tab) {
    return tab.fileId || tab.id;
  }

  // Close a file tab, asking first when any of its trees has unsaved changes.
  function requestCloseTreeTab(tabId) {
    const closing = treeTabs.find((tab) => tab.id === tabId);
    if (!closing) return;
    const fileId = fileIdOfTab(closing);
    const hasUnsavedChanges = treeTabs.some((tab) => fileIdOfTab(tab) === fileId && tab.isDirty);
    if (!hasUnsavedChanges) {
      closeTreeTab(tabId);
      return;
    }
    setCloseRequest({ kind: "file", tabId, fileId, fileName: closing.fileName || closing.name, saving: false });
  }

  function confirmCloseWithoutSaving() {
    const request = closeRequest;
    setCloseRequest(null);
    if (request?.kind === "file") closeTreeTab(request.tabId);
    if (request?.kind === "window") void getCurrentWindow().destroy();
  }

  // Saving works on the active file, so switch to it first; the effect below saves once it is active.
  function saveThenClose() {
    if (closeRequest?.kind !== "file") return;
    setCloseRequest({ ...closeRequest, saving: true });
    if (activeFileId !== closeRequest.fileId) {
      updateEditor((present) => ({ ...present, activeTreeId: closeRequest.tabId }), { preserveDirty: true });
    }
  }

  useEffect(() => {
    if (!closeRequest?.saving || activeFileId !== closeRequest.fileId) return;
    let cancelled = false;
    (async () => {
      // A tree without a file of its own (for example one built in Biloba) is saved as a project.
      const saved = activeTree?.filePath ? await saveCurrentFile() : await saveProject(true);
      if (cancelled) return;
      setCloseRequest(null);
      if (saved) closeTreeTab(closeRequest.tabId);
    })();
    return () => {
      cancelled = true;
    };
    // Run once per save request, after the file to save has become active.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeRequest?.saving, activeFileId]);

  // Ask before the window closes with unsaved files (desktop), or warn in the browser.
  useEffect(() => {
    if (window.__TAURI_INTERNALS__) {
      let unlisten = null;
      let disposed = false;
      getCurrentWindow().onCloseRequested((event) => {
        if (!dirtyFileNamesRef.current.length) return;
        event.preventDefault();
        setCloseRequest({ kind: "window", fileNames: [...dirtyFileNamesRef.current] });
      }).then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      }).catch((error) => console.error("Could not watch window closing", error));
      return () => {
        disposed = true;
        unlisten?.();
      };
    }
    function warnBeforeUnload(event) {
      if (!dirtyFileNamesRef.current.length) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, []);

  return { closeRequest, confirmCloseWithoutSaving, dirtyFileNames, requestCloseTreeTab, saveThenClose, setCloseRequest };
}
