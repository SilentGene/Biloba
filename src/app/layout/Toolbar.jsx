import { Paintbrush, RotateCcw, RotateCw, Scissors } from "lucide-react";
import { DropdownTool, ToolButton } from "../../ui/toolbar/controls.jsx";
import { pruneModes } from "../appInfo.js";
import { FileTools } from "./FileTools.jsx";
import { TreeTools } from "./TreeTools.jsx";
import { useAppContext } from "../AppContext.js";
import { WindowControls, windowChrome } from "./WindowControls.jsx";
import { translateOptions, useLanguage } from "../../i18n.jsx";

// The top toolbar: files, undo, zoom and tree tools.
export function Toolbar() {
  const { t } = useLanguage();
  const {
    activeHistory,
    hasActiveTree,
    openMenu,
    openPruneDialog,
    openStyleRules,
    redoEditor,
    setOpenMenu,
    setStatus,
    styleRulesOpen,
    toggleReplacePopover,
    toolbarRef,
    undoEditor
  } = useAppContext();
  return (
    <header className={`toolbar window-chrome-${windowChrome}`} ref={toolbarRef} data-tauri-drag-region>
      <div className="toolbar-brand" data-tauri-drag-region>
        <img className="brand-mark" src="./logo-360px.png" alt="Biloba logo" />
        <strong>{t("Biloba")}</strong>
      </div>
      <span className="toolbar-divider" data-tauri-drag-region />
      <FileTools />
      <span className="toolbar-divider" data-tauri-drag-region />
      <div className="toolbar-group">
        <ToolButton
          icon={RotateCcw}
          label={t("Undo")}
          onClick={() => {
            undoEditor();
            setStatus(t("Undid last adjustment"));
          }}
          disabled={!hasActiveTree || !activeHistory.past.length}
        />
        <ToolButton
          icon={RotateCw}
          label={t("Redo")}
          onClick={() => {
            redoEditor();
            setStatus(t("Redid adjustment"));
          }}
          disabled={!hasActiveTree || !activeHistory.future.length}
        />
      </div>
      <span className="toolbar-divider" data-tauri-drag-region />
      <TreeTools />
      <span className="toolbar-divider" data-tauri-drag-region />
      <div className="toolbar-group overflow-tools">
        <div className="dropdown-tool replace-tool">
          <ToolButton
            iconSrc="./tool-icons/replace-icon.svg"
            label={t("Replace")}
            active={openMenu === "replace"}
            onClick={toggleReplacePopover}
            disabled={!hasActiveTree}
          />
        </div>
        <DropdownTool
          icon={Scissors}
          label={t("Reduce")}
          open={openMenu === "prune"}
          onToggle={() => setOpenMenu((value) => (value === "prune" ? null : "prune"))}
          items={translateOptions(pruneModes, t)}
          onSelect={openPruneDialog}
          disabled={!hasActiveTree}
        />
      </div>
      <span className="toolbar-divider" data-tauri-drag-region />
      <div className="toolbar-group style-rules-tool">
        <ToolButton
          icon={Paintbrush}
          label={t("Style Editor")}
          active={styleRulesOpen}
          onClick={() => openStyleRules()}
          disabled={!hasActiveTree}
        />
      </div>
      <div className="toolbar-drag-space" data-tauri-drag-region />
      <WindowControls />
    </header>
  );
}
