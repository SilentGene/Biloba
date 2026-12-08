import { RotateCcw, RotateCw } from "lucide-react";
import { ToolButton } from "../../ui/toolbar/controls.jsx";
import { FileTools } from "./FileTools.jsx";
import { TreeTools } from "./TreeTools.jsx";
import { ToolbarTool } from "./ToolbarTool.jsx";
import { MoreTools } from "./MoreTools.jsx";
import { useAppContext } from "../AppContext.js";
import { useToolbarTools } from "../hooks/useToolbarTools.js";
import { useToolbarOverflow } from "../hooks/useToolbarOverflow.js";
import { WindowControls, windowChrome } from "./WindowControls.jsx";
import { useLanguage } from "../../i18n.jsx";

// The top toolbar: files, undo, zoom and tree tools. Tools right of the zoom controls that do
// not fit in the window go, from the right, into the More menu (useToolbarOverflow).
export function Toolbar() {
  const { language, t } = useLanguage();
  const {
    activeHistory,
    hasActiveTree,
    redoEditor,
    setStatus,
    toolbarRef,
    undoEditor
  } = useAppContext();
  const tools = useToolbarTools();
  const hiddenCount = useToolbarOverflow(toolbarRef, tools.map((tool) => tool.key), language);
  const shown = tools.slice(0, tools.length - hiddenCount);
  const hidden = tools.slice(tools.length - hiddenCount);
  const shownIn = (group) => shown.filter((tool) => tool.group === group);
  const editTools = shownIn("edit");
  const styleTools = shownIn("style");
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
      <TreeTools tools={shownIn("tree")} />
      {editTools.length > 0 && (
        <>
          <span className="toolbar-divider" data-tauri-drag-region />
          <div className="toolbar-group overflow-tools">
            {editTools.map((tool) => <ToolbarTool key={tool.key} tool={tool} />)}
          </div>
        </>
      )}
      {styleTools.length > 0 && (
        <>
          <span className="toolbar-divider" data-tauri-drag-region />
          <div className="toolbar-group style-rules-tool">
            {styleTools.map((tool) => <ToolbarTool key={tool.key} tool={tool} />)}
          </div>
        </>
      )}
      {hidden.length > 0 && (
        <>
          <span className="toolbar-divider" data-tauri-drag-region />
          <div className="toolbar-group">
            <MoreTools tools={hidden} />
          </div>
        </>
      )}
      <div className="toolbar-drag-space" data-tauri-drag-region />
      <WindowControls />
    </header>
  );
}
