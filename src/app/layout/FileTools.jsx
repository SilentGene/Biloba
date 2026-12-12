import { useState } from "react";
import { Modal, Input } from "antd";
import {
  FolderOpen,
  HardDriveDownload,
  History,
  BookmarkPlus,
  ListRestart,
  Pencil,
  Trash2,
  Save,
  SquareArrowRight
} from "lucide-react";
import { DropdownTool, ToolButton } from "../../ui/toolbar/controls.jsx";
import { exportFormats, gitHubOpenItem, gitHubSaveItem, importFormats, saveFormats } from "../../io/formats.js";
import { useAppContext } from "../AppContext.js";
import { translateOptions, useLanguage } from "../../i18n.jsx";

function VersionMenu() {
  const { t, language } = useLanguage();
  const { library, hasActiveTree, openMenu, setOpenMenu } = useAppContext();
  const [action, setAction] = useState(null);
  const [draft, setDraft] = useState("");
  const open = openMenu === "versions";
  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "medium" });
  const items = open ? library.versions.map(({ id, name, date: saved }, index) => {
    const label = name || t("Version {version}", { version: index + 1 });
    const hint = Number.isFinite(Date.parse(saved)) ? date.format(new Date(saved)) : "";
    return { id, name, label, hint, title: [label, hint].join(" · ") };
  }).reverse() : [];
  const deleting = action?.type === "delete";
  const title = deleting ? t("Delete version") : t("Rename version");
  function start(item, type) {
    setOpenMenu(null);
    setDraft(item.name || "");
    setAction({ item, type });
  }
  async function confirm() {
    if (!action || library.historyBusy || (!deleting && !draft.trim())) return;
    const change = deleting ? { type: "delete" } : { type: "rename", name: draft };
    if (await library.updateVersion(action.item.id, change)) setAction(null);
  }
  return (
    <>
      <DropdownTool
        icon={ListRestart}
        label={t("Versions")}
        disabled={!hasActiveTree}
        open={open}
        onToggle={() => setOpenMenu(open ? null : "versions")}
        items={items}
        menuClassName="version-menu"
        emptyText={t("Use “Save current version” to add a version here.")}
        onSelect={(id) => {
          setOpenMenu(null);
          void library.openVersion(id);
        }}
        renderActions={(item) => (
          <>
            <button type="button" className="version-action" title={t("Rename version")}
              aria-label={t("Rename version") + " · " + item.label} onClick={() => start(item, "rename")}>
              <Pencil size={15} />
            </button>
            <button type="button" className="version-action danger" title={t("Delete version")}
              aria-label={t("Delete version") + " · " + item.label} onClick={() => start(item, "delete")}>
              <Trash2 size={15} />
            </button>
          </>
        )}
      />
      <Modal destroyOnHidden open={Boolean(action)} title={title} okText={deleting ? title : t("Save")}
        okButtonProps={{ danger: deleting, disabled: !deleting && !draft.trim() }}
        cancelText={t("Cancel")} confirmLoading={library.historyBusy}
        onCancel={() => { if (!library.historyBusy) setAction(null); }} onOk={confirm}>
        <p style={{ overflowWrap: "anywhere" }}>{action?.item.title}</p>
        {deleting ? (
          <p>{t("This permanently deletes only this version. The current project and other versions will be kept.")}</p>
        ) : (
          <Input autoFocus aria-label={title} value={draft} disabled={library.historyBusy}
            onChange={(event) => setDraft(event.target.value)} onPressEnter={confirm} />
        )}
      </Modal>
    </>
  );
}

export function FileTools() {
  const [versionName,setVersionName]=useState(null);
  const [saving,setSaving]=useState(false);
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
      {library.enabled ? (
        <ToolButton icon={FolderOpen} label={t("Tree library")} onClick={library.showHome} />
      ) : (
        <DropdownTool
          icon={FolderOpen}
          label={t("Open")}
          open={openMenu === "open"}
          onToggle={() => setOpenMenu((value) => (value === "open" ? null : "open"))}
          items={translateOptions(gitHubAvailable ? [...importFormats, gitHubOpenItem] : importFormats, t)}
          onSelect={openFilesAs}
        />
      )}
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
      {library.enabled && <>
        <ToolButton icon={BookmarkPlus} label={t("Save current version")} onClick={()=>{setOpenMenu(null);setVersionName("");}} disabled={!hasActiveTree}/>
        <Modal destroyOnHidden open={versionName!==null} title={t("Save current version")} okText={t("Save")} cancelText={t("Cancel")}
          confirmLoading={saving} onCancel={()=>{if(!saving)setVersionName(null);}} onOk={async()=>{
            setSaving(true);
            try { if(await library.save(false, versionName.trim()))setVersionName(null); } finally {setSaving(false);}
          }}>
          <Input autoFocus aria-label={t("Version name (optional)")} placeholder={t("Version name (optional)")} value={versionName||""} onChange={e=>setVersionName(e.target.value)} />
        </Modal>
      </>}
      {library.enabled ? <VersionMenu /> : <DropdownTool
        icon={HardDriveDownload}
        label={t("Save As")}
        open={openMenu === "save-as"}
        onToggle={() => setOpenMenu((value) => (value === "save-as" ? null : "save-as"))}
        items={translateOptions(gitHubAvailable ? [...saveFormats, gitHubSaveItem] : saveFormats, t)}
        onSelect={saveAs}
        disabled={!hasActiveTree}
      />}
      <DropdownTool
        icon={SquareArrowRight}
        label={t("Export")}
        open={openMenu === "export"}
        onToggle={() => setOpenMenu((value) => (value === "export" ? null : "export"))}
        items={translateOptions(library.enabled ? [{id:"bba",label:"BBA",hint:"Biloba project"},...exportFormats] : exportFormats, t)}
        onSelect={id=>id==="bba"?saveAs(id):exportAs(id)}
        disabled={!hasActiveTree}
      />
    </div>
  );
}
