import {
  FolderOpen,
  HardDriveDownload,
  History,
  Save,
  SquareArrowRight
} from "lucide-react";
import { DropdownTool, ToolButton } from "../../ui/toolbar/controls.jsx";
import { exportFormats, gitHubOpenItem, gitHubSaveItem, importFormats, saveFormats } from "../../io/formats.js";
import { useAppContext } from "../AppContext.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

// Open, recent files, save, save as and export.
export function FileTools() {
  const { t } = useLanguage();
  const {
    library, exportAs,
    gitHubAvailable,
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
      {library.enabled && <ToolButton icon={FolderOpen} label="进化树库" onClick={library.showHome}/>}
      <DropdownTool
        icon={FolderOpen}
        label={t("Open")}
        open={openMenu === "open"}
        onToggle={() => setOpenMenu((value) => (value === "open" ? null : "open"))}
        items={translateOptions(gitHubAvailable && !library.enabled ? [...importFormats, gitHubOpenItem] : importFormats, t)}
        onSelect={openFilesAs}
      />
      <DropdownTool
        icon={History}
        label={t("Recent")}
        open={openMenu === "recent"}
        onToggle={() => setOpenMenu((value) => (value === "recent" ? null : "recent"))}
        items={recentMenuItems}
        onSelect={openRecentFile}
        onRemove={removeRecentFile}
        emptyText={t("No recent files")}
        menuClassName="recent-menu"
      />
      <ToolButton icon={Save} label={t("Save")} onClick={saveCurrentFile} disabled={!hasActiveTree} />
      <DropdownTool
        icon={HardDriveDownload}
        label={t("Save As")}
        open={openMenu === "save-as"}
        onToggle={() => setOpenMenu((value) => (value === "save-as" ? null : "save-as"))}
        items={translateOptions(gitHubAvailable && !library.enabled ? [...saveFormats, gitHubSaveItem] : library.enabled ? [{id:"bba",label:"BBA",hint:".bba"}] : saveFormats, t)}
        onSelect={saveAs}
        disabled={!hasActiveTree}
      />
      <DropdownTool
        icon={SquareArrowRight}
        label={t("Export")}
        open={openMenu === "export"}
        onToggle={() => setOpenMenu((value) => (value === "export" ? null : "export"))}
        items={translateOptions(library.enabled ? [{id:"bba",label:"BBA",hint:"完整项目"},...exportFormats] : exportFormats, t)}
        onSelect={id=>id==="bba"?saveAs(id):exportAs(id)}
        disabled={!hasActiveTree}
      />
    </div>
  );
}
