import { useEffect } from "react";

// Keyboard shortcuts.
// Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z; Cmd on macOS) undo and redo editor changes, except in text
// fields, which keep their own text undo.
export function useShortcuts({
  activeTreeId, canRedo, canUndo, onRedo, onUndo, openFilesAs, requestCloseTreeTab, saveCurrentFile,
  saveProject, toggleFullscreen
}) {
  useEffect(() => {
    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    const handleShortcut = (event) => {
      if(document.querySelector("[data-library-home]")) return;
      const key = event.key.toLowerCase();
      const primaryModifier = isMac ? event.metaKey : event.ctrlKey;
      const hasUnexpectedModifier = event.altKey || (isMac ? event.ctrlKey : event.metaKey);

      if (event.key === "F11" || (isMac && event.ctrlKey && event.metaKey && key === "f")) {
        event.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (!primaryModifier || hasUnexpectedModifier) return;

      if (key === "z" || key === "y") {
        if (isTextEditingTarget(event.target)) return;
        const redo = key === "y" ? !event.shiftKey : event.shiftKey;
        event.preventDefault();
        if (redo) {
          if (canRedo) onRedo();
        } else if (canUndo) {
          onUndo();
        }
      } else if (key === "o" && !event.shiftKey) {
        event.preventDefault();
        void openFilesAs("project");
      } else if (key === "s") {
        event.preventDefault();
        if (event.shiftKey) void saveProject(true);
        else void saveCurrentFile();
      } else if (key === "d" && !event.shiftKey) {
        event.preventDefault();
        void openFilesAs("dataset");
      } else if (key === "f" && !event.shiftKey) {
        const searchInput = document.getElementById("leaf-label-search");
        if (searchInput) {
          event.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      } else if (key === "w" && !event.shiftKey) {
        event.preventDefault();
        if (activeTreeId) requestCloseTreeTab(activeTreeId);
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  });
}

function isTextEditingTarget(target) {
  if (!target || typeof target !== "object") return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (target.type || "text").toLowerCase();
  return !["button", "checkbox", "color", "radio", "range", "reset", "submit"].includes(type);
}
