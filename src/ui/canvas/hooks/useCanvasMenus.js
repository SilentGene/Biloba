import { t } from "../../../i18nCore.js";
import { errorText } from "../../../utils/errorText.js";
// Node menu actions, the scale bar menu, dropping datasets on the canvas, and copying.
export function useCanvasMenus({
  dragDepthRef, menuMeta, onDatasetDrop, onError, onNodeMenuAction, onScaleBarValueChange, onStatus,
  scaleMenu, setActiveNodeSubmenu, setDatasetDragActive, setNodeMenu, setScaleMenu
}) {
  function chooseNodeMenuAction(action) {
    if (!menuMeta) return;
    onNodeMenuAction?.(action, menuMeta.node);
    setNodeMenu(null);
    setActiveNodeSubmenu(null);
  }

  function updateNodeSubmenu(event) {
    const submenu = event.target.closest("[data-node-submenu]");
    setActiveNodeSubmenu(submenu?.dataset.nodeSubmenu ?? null);
  }

  function applyScaleBarDraft(event) {
    event.preventDefault();
    const value = Number(scaleMenu?.draft);
    if (!Number.isFinite(value) || value <= 0) {
      onStatus?.(t("Scale bar value must be a positive number"));
      return;
    }
    onScaleBarValueChange?.(value);
    setScaleMenu(null);
    onStatus?.(t("Scale bar: {value}", { value: Number(value.toPrecision(6)) }));
  }

  function resetScaleBarValue() {
    onScaleBarValueChange?.(null);
    setScaleMenu(null);
    onStatus?.(t("Scale bar reset to automatic value"));
  }

  function hasDraggedFiles(event) {
    return [...(event.dataTransfer?.types || [])].includes("Files");
  }

  function onCanvasDragEnter(event) {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDatasetDragActive(true);
  }

  function onCanvasDragOver(event) {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDatasetDragActive(true);
  }

  function onCanvasDragLeave(event) {
    if (!hasDraggedFiles(event)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDatasetDragActive(false);
  }

  async function onCanvasDrop(event) {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setDatasetDragActive(false);
    const files = [...(event.dataTransfer?.files || [])];
    if (!files.length) {
      onStatus?.(t("Drop a dataset file to apply its styles"));
      return;
    }
    try {
      await onDatasetDrop?.(files);
    } catch (error) {
      onError?.(t("Could not import dropped dataset: {message}", { message: errorText(error) }));
    }
  }

  async function copyNodeMenuText(text, message = t("Copied to clipboard")) {
    try {
      await navigator.clipboard.writeText(text);
      onStatus?.(message);
      return true;
    } catch (error) {
      onStatus?.(t("Could not copy to clipboard: {message}", { message: errorText(error) }));
      return false;
    }
  }

  return {
    applyScaleBarDraft, chooseNodeMenuAction, copyNodeMenuText, onCanvasDragEnter, onCanvasDragLeave,
    onCanvasDragOver, onCanvasDrop, resetScaleBarValue, updateNodeSubmenu
  };
}
