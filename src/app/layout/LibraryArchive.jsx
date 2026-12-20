import { Button, Checkbox, Modal } from "antd";
import { Download, Upload } from "lucide-react";
import { useState } from "react";
import { useAppContext } from "../AppContext.js";

// The Library window's Export and Import buttons (footer) and their dialogs: export writes the
// chosen collections and a copy of their trees into one zip (io/libraryArchive.js); import reads
// such a zip and adds its collections after the current ones or replaces them.

function ExportDialog({ open, onClose }) {
  const { exportLibraryArchive, library, t } = useAppContext();
  const [chosen, setChosen] = useState(() => new Set(library.collections.map((collection) => collection.id)));
  const [busy, setBusy] = useState(false);
  const ids = library.collections.map((collection) => collection.id);
  const allChosen = ids.length > 0 && ids.every((id) => chosen.has(id));
  const someChosen = ids.some((id) => chosen.has(id));

  function toggle(id, checked) {
    setChosen((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function run() {
    setBusy(true);
    const saved = await exportLibraryArchive(ids.filter((id) => chosen.has(id)));
    setBusy(false);
    if (saved) onClose();
  }

  return (
    <Modal
      title={t("Export library")}
      open={open}
      onCancel={onClose}
      okText={t("Export")}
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
  const [exporting, setExporting] = useState(false);
  const [archive, setArchive] = useState(null);

  async function startImport() {
    const read = await readLibraryArchiveFile();
    if (read) setArchive(read);
  }

  return (
    <span className="library-footer-actions">
      <Button size="small" type="text" icon={<Download size={13} />} disabled={!library.collections.length} onClick={() => setExporting(true)}>
        {t("Export library")}
      </Button>
      <Button size="small" type="text" icon={<Upload size={13} />} onClick={startImport}>
        {t("Import library")}
      </Button>
      {exporting && <ExportDialog open={exporting} onClose={() => setExporting(false)} />}
      <ImportDialog archive={archive} onClose={() => setArchive(null)} />
    </span>
  );
}
