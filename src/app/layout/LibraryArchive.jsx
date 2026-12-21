import { Button, Checkbox, Modal, Select, Switch } from "antd";
import { DatabaseBackup, FolderOpen, Upload } from "lucide-react";
import { useState } from "react";
import { translateOptions } from "../../i18nCore.js";
import { backupIntervals, backupKeepOptions, nextBackupTime } from "../../io/libraryBackup.js";
import { useAppContext } from "../AppContext.js";

// The Library window's Backup and Import buttons (footer) and their dialogs: a backup writes the
// chosen collections and a copy of their trees into one zip (io/libraryArchive.js), now or, once
// the user switches it on, automatically (io/libraryBackup.js); import reads such a zip and adds
// its collections after the current ones or replaces them.

function formatTime(iso) {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
}

// Automatic backups of all collections into a folder; changes apply at once.
function AutoBackupSettings() {
  const { backupSettings, changeBackupSettings, chooseBackupFolder, setAutoBackup, t } = useAppContext();
  const [busy, setBusy] = useState(false);
  const next = nextBackupTime(backupSettings);

  async function toggle(enabled) {
    setBusy(true);
    await setAutoBackup(enabled);
    setBusy(false);
  }

  return (
    <section className="library-backup-auto">
      <label className="library-backup-switch">
        <Switch size="small" checked={backupSettings.enabled} loading={busy} onChange={toggle} />
        <strong>{t("Back up automatically")}</strong>
      </label>
      <p className="library-archive-hint">
        {t("All selected collections and a copy of their trees are saved as a zip file in a folder you choose.")}
      </p>
      {(backupSettings.enabled || backupSettings.folder) && (
        <div className="library-backup-grid">
          <span>{t("Folder")}</span>
          <span className="library-backup-folder">
            <code title={backupSettings.folder}>{backupSettings.folder || "—"}</code>
            <Button size="small" icon={<FolderOpen size={13} />} onClick={chooseBackupFolder}>{t("Change")}</Button>
          </span>
          <span>{t("How often")}</span>
          <Select
            size="small"
            value={backupSettings.interval}
            options={translateOptions(backupIntervals, t)}
            onChange={(interval) => changeBackupSettings({ interval })}
          />
          <span>{t("Delete old backups")}</span>
          <Select
            size="small"
            value={backupSettings.keep}
            options={translateOptions(backupKeepOptions, t)}
            onChange={(keep) => changeBackupSettings({ keep })}
          />
          {backupSettings.lastBackup && (
            <>
              <span>{t("Last backup")}</span>
              <span>{formatTime(backupSettings.lastBackup)}</span>
            </>
          )}
          {next && (
            <>
              <span>{t("Next backup")}</span>
              <span>{next.getTime() <= Date.now() ? t("When Biloba next checks (within an hour)") : formatTime(next.toISOString())}</span>
            </>
          )}
        </div>
      )}
      {backupSettings.keep > 0 && (backupSettings.enabled || backupSettings.folder) && (
        <p className="library-archive-hint">
          {t("Biloba keeps the latest {count} automatic backups in that folder and deletes older ones. Other files there are never touched.", { count: backupSettings.keep })}
        </p>
      )}
    </section>
  );
}

function BackupDialog({ open, onClose }) {
  const { autoBackupAvailable, backupSettings, changeBackupSettings, exportLibraryArchive, library, t } = useAppContext();
  const ids = library.collections.map((collection) => collection.id);
  // The ticks are kept (as the unticked ids) and used by automatic backups too, so a collection
  // made later is ticked.
  const [chosen, setChosenState] = useState(() => new Set(ids.filter((id) => !backupSettings.excluded.includes(id))));
  const [busy, setBusy] = useState(false);
  const allChosen = ids.length > 0 && ids.every((id) => chosen.has(id));
  const someChosen = ids.some((id) => chosen.has(id));

  function setChosen(next) {
    setChosenState(next);
    changeBackupSettings({ excluded: ids.filter((id) => !next.has(id)) });
  }

  function toggle(id, checked) {
    const next = new Set(chosen);
    if (checked) next.add(id);
    else next.delete(id);
    setChosen(next);
  }

  async function run() {
    setBusy(true);
    const saved = await exportLibraryArchive(ids.filter((id) => chosen.has(id)));
    setBusy(false);
    if (saved) onClose();
  }

  return (
    <Modal
      title={t("Backup library")}
      open={open}
      onCancel={onClose}
      okText={t("Back up now")}
      cancelText={t("Cancel")}
      onOk={run}
      okButtonProps={{ disabled: !someChosen, loading: busy }}
      destroyOnHidden
    >
      <p className="library-archive-hint">
        {t("The trees of the chosen collections are copied into a library folder, with a library.json that lists the collections, all in one zip file.")}
      </p>
      <Checkbox
        className="library-archive-all"
        checked={allChosen}
        indeterminate={someChosen && !allChosen}
        onChange={(event) => setChosen(new Set(event.target.checked ? ids : []))}
      >
        {t("All collections")}
      </Checkbox>
      <div className="library-archive-list">
        {library.collections.map((collection) => (
          <Checkbox key={collection.id} checked={chosen.has(collection.id)} onChange={(event) => toggle(collection.id, event.target.checked)}>
            {collection.name}
            <small>{t("{count} files", { count: collection.files.length })}</small>
          </Checkbox>
        ))}
      </div>
      {autoBackupAvailable && <AutoBackupSettings />}
    </Modal>
  );
}

function ImportDialog({ archive, onClose }) {
  const { importLibraryArchive, t } = useAppContext();
  const [busy, setBusy] = useState("");

  async function run(mode) {
    setBusy(mode);
    const done = await importLibraryArchive(archive, mode);
    setBusy("");
    if (done) onClose();
  }

  return (
    <Modal
      title={t("Import library")}
      open={Boolean(archive)}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>{t("Cancel")}</Button>,
        <Button key="replace" danger loading={busy === "replace"} disabled={Boolean(busy)} onClick={() => run("replace")}>
          {t("Overwrite")}
        </Button>,
        <Button key="append" type="primary" loading={busy === "append"} disabled={Boolean(busy)} onClick={() => run("append")}>
          {t("Append")}
        </Button>
      ]}
    >
      {archive && (
        <>
          <p>
            <strong>{archive.fileName}</strong>
            {" · "}
            {t("{collections} collections, {files} trees", { collections: archive.library.collections.length, files: archive.files.length })}
          </p>
          <p className="library-archive-hint">
            {t("Append adds its collections after yours. Overwrite removes your current collections first; the files on disk are not touched.")}
          </p>
          {archive.files.length > 0 && (
            <p className="library-archive-hint">{t("Next, choose a folder: the trees are put in a new folder inside it.")}</p>
          )}
        </>
      )}
    </Modal>
  );
}

export function LibraryArchiveButtons() {
  const { library, readLibraryArchiveFile, t } = useAppContext();
  const [backingUp, setBackingUp] = useState(false);
  const [archive, setArchive] = useState(null);

  async function startImport() {
    const read = await readLibraryArchiveFile();
    if (read) setArchive(read);
  }

  return (
    <span className="library-footer-actions">
      <Button size="small" type="text" icon={<DatabaseBackup size={13} />} disabled={!library.collections.length} onClick={() => setBackingUp(true)}>
        {t("Backup library")}
      </Button>
      <Button size="small" type="text" icon={<Upload size={13} />} onClick={startImport}>
        {t("Import library")}
      </Button>
      {backingUp && <BackupDialog open={backingUp} onClose={() => setBackingUp(false)} />}
      <ImportDialog archive={archive} onClose={() => setArchive(null)} />
    </span>
  );
}
