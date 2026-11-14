import {
  FolderOpen,
  HardDriveDownload,
  History,
  Save,
  SquareArrowRight
} from "lucide-react";
import { DropdownTool, ToolButton } from "../../ui/toolbar/controls.jsx";
import { exportFormats, importFormats, saveFormats } from "../../io/formats.js";
import { useAppContext } from "../AppContext.js";

// Open, recent files, save, save as and export.
export function FileTools() {
  const {
    exportAs,
    hasActiveTree,
    openFilesAs,
    openMenu,
    openRecentFile,
    recentMenuItems,
    removeRecentFile,
    saveAs,
    saveCurrentFile,
    setOpenMenu
  } = useAppContext();
  return (
    <div className="toolbar-group file-tools">
      <DropdownTool
        icon={FolderOpen}
        label="Open"
        open={openMenu === "open"}
        onToggle={() => setOpenMenu((value) => (value === "open" ? null : "open"))}
        items={importFormats}
        onSelect={openFilesAs}
      />
      <DropdownTool
        icon={History}
        label="Recent"
        open={openMenu === "recent"}
        onToggle={() => setOpenMenu((value) => (value === "recent" ? null : "recent"))}
        items={recentMenuItems}
        onSelect={openRecentFile}
        onRemove={removeRecentFile}
        emptyText="No recent files"
        menuClassName="recent-menu"
      />
      <ToolButton icon={Save} label="Save" onClick={saveCurrentFile} disabled={!hasActiveTree} />
      <DropdownTool
        icon={HardDriveDownload}
        label="Save As"
        open={openMenu === "save-as"}
        onToggle={() => setOpenMenu((value) => (value === "save-as" ? null : "save-as"))}
        items={saveFormats}
        onSelect={saveAs}
        disabled={!hasActiveTree}
      />
      <DropdownTool
        icon={SquareArrowRight}
        label="Export"
        open={openMenu === "export"}
        onToggle={() => setOpenMenu((value) => (value === "export" ? null : "export"))}
        items={exportFormats}
        onSelect={exportAs}
        disabled={!hasActiveTree}
      />
    </div>
  );
}
