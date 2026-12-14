import { DatingDialog } from "../dating/DatingDialog.jsx";
import { ReconcileDialog } from "../reconciliation/ReconcileDialog.jsx";
import { useLanguage, languageOptions } from "../i18n.jsx";
import { useState } from "react";
import { Modal } from "antd";
import {
  Clock3,
  GitMerge,
  Folder,
  FolderOpen,
  FolderPlus,
  Library,
  Search,
  Download,
  FileInput,
  Pencil,
  Trash2,
  ChevronsRight,
  RefreshCw,
} from "lucide-react";
import { importFormats } from "../io/formats.js";
import "./library.css";

const dateFormat = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
};

export function LibraryHome({ library: l, readDroppedFiles }) {
  const { t, language, setLanguage } = useLanguage();
  const date = (value) =>
    Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(language, dateFormat).format(new Date(value))
      : "—";
  const [dating,setDating]=useState(false);
  const [datedTree,setDatedTree]=useState(null);
  const [reconciling,setReconciling]=useState(false);
  const [deleting, setDeleting] = useState(null);
  const [versionId, setVersionId] = useState("");
  const [query, setQuery] = useState(""),
    [format, setFormat] = useState("auto"),
    [folderName, setFolderName] = useState(null);
  const [target, setTarget] = useState(""),
    [editing, setEditing] = useState(null),
    [name, setName] = useState(""),
    [description, setDescription] = useState("");
  const rows = l.files
    .filter((f) => !l.dir || f.rel.startsWith(l.dir + "/"))
    .flatMap((f) =>
      (f.info?.trees || [{ name: f.rel.split("/").pop(), description: f.problem }]).map((tree, index) => ({
        f,
        tree,
        index,
      })),
    )
    .filter(({ tree, f }) =>
      [tree.name, tree.description, f.rel, ...(f.info?.types || [])]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (Date.parse(b.f.info?.modified) || 0) - (Date.parse(a.f.info?.modified) || 0) ||
        a.tree.name.localeCompare(b.tree.name),
    );
  const changeDir = (dir) => {
    l.setDir(dir);
    setFolderName(null);
    setEditing(null);
  };
  const onImport = (kind) =>
    l.task(async () => {
      const files = await window.biloba.openFiles(kind);
      if (kind !== "project" && files.some((f) => /\.bba$/i.test(f.name)))
        throw Error(t("Import BBA project"));
      await l.importFiles(files, kind, false);
    });
  return (
    <main
      className="tree-library"
      data-library-home
      aria-busy={l.busy}
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const dropped = Array.from(e.dataTransfer?.files || []);
        if (dropped.length) l.task(async () => l.importFiles(await readDroppedFiles(dropped), "auto", false));
      }}
    >
      <header className="lib-top" data-tauri-drag-region>
        <img src="./logo-360px.png" alt="" />
        <strong>Biloba</strong>
        <span>{t("Tree library")}</span>
        <select
          aria-label={t("Language")}
          style={{ marginLeft: "auto" }}
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {languageOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </header>
      {!l.root ? (
        <section className="lib-welcome">
          <Library size={36} />
          <h1>{t("Tree library")}</h1>
          <p>{t("Choose a folder for Biloba_library. You can use iCloud Drive or another synced folder.")}</p>
          <button className="lib-primary" disabled={l.busy} onClick={() => l.task(l.choose)}>
            <FolderOpen size={17} />
            {t("Choose library location")}
          </button>
          {l.error && <p role="alert">{l.error}</p>}
        </section>
      ) : (
        <div className="lib-layout">
          <aside>
            <div className="lib-aside-title">
              <h2>{t("Folders")}</h2>
              <button
                title={t("New folder")}
                aria-label={t("New folder")}
                disabled={l.busy || l.dir.split("/").filter(Boolean).length >= 3}
                onClick={() => setFolderName("")}
              >
                <FolderPlus size={17} />
              </button>
            </div>
            <nav aria-label={t("Folders")}>
              {["", ...l.folders].map((path) => (
                <button
                  key={path}
                  className={path === l.dir ? "chosen" : ""}
                  style={{ paddingLeft: 10 + 12 * path.split("/").filter(Boolean).length }}
                  onClick={() => changeDir(path)}
                >
                  {path === l.dir ? <FolderOpen size={16} /> : <Folder size={16} />}{" "}
                  {path.split("/").pop() || t("All trees")}
                </button>
              ))}
            </nav>
            {folderName !== null && (
              <form
                className="lib-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  l.task(async () => {
                    await l.createFolder(folderName.trim());
                    changeDir([l.dir, folderName.trim()].filter(Boolean).join("/"));
                  });
                }}
              >
                <label>
                  {t("Name")}
                  <input
                    autoFocus
                    required
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                  />
                </label>
                <div>
                  <button className="lib-primary" disabled={l.busy}>
                    {t("Create")}
                  </button>{" "}
                  <button type="button" onClick={() => setFolderName(null)}>
                    {t("Cancel")}
                  </button>
                </div>
              </form>
            )}
            <footer>
              <small>{t("Current library")}</small>
              <span title={l.root}>{l.root}</span>
              <button
                onClick={() =>
                  l.task(async () => {
                    await l.choose();
                    setEditing(null);
                    setFolderName(null);
                  })
                }
              >
                {t("Change location")}
              </button>
            </footer>
          </aside>
          <section className="lib-content">
            <div className="lib-heading">
              <div>
                <h1>{l.dir.split("/").pop() || t("All trees")}</h1>
                <small>
                  {l.dir || t("Tree library")} · {t("{count} trees", { count: rows.length })}
                </small>
              </div>
              <button aria-label={t("Refresh")} onClick={() => l.task(l.refresh)}>
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="lib-actions">
              <select
                aria-label={t("Detect tree format")}
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                <option value="auto">{t("Detect tree format")}</option>
                {importFormats
                  .filter((x) => x.id !== "project")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {t(x.label)}
                    </option>
                  ))}
              </select>
              <button className="lib-primary" disabled={l.busy} onClick={() => onImport(format)}>
                <FileInput size={16} />
                {t("Import trees")}
              </button>
              <button disabled={l.busy} onClick={() => onImport("project")}>
                <FolderOpen size={16} />
                {t("Import BBA project")}
              </button>
              <button disabled={l.busy} onClick={()=>setDating(true)}>
                <Clock3 size={16} />
                {t("Divergence dating")}
              </button>
              <button disabled={l.busy} onClick={()=>setReconciling(true)}>
                <GitMerge size={16} />
                {t("Reconcile trees")}
              </button>
              <label className="lib-search">
                <Search size={15} />
                <input
                  aria-label={t("Search trees, descriptions or datasets")}
                  placeholder={t("Search trees, descriptions or datasets")}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
            {l.error && (
              <p className="lib-error" role="alert">
                {l.error}
              </p>
            )}
            {editing && (
              <form
                className="lib-form lib-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  l.task(async () => {
                    await l.editInfo(editing.f, editing.index, name, description);
                    setEditing(null);
                  });
                }}
              >
                <label>
                  {t("Tree name")}
                  <input required autoFocus value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label>
                  {t("Description")}
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                </label>
                <label>
                  {t("Folders")}
                  <select
                    aria-label={t("Folders")}
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  >
                    {["", ...l.folders].map((p) => (
                      <option key={p} value={p}>
                        {p || t("Library root")}
                      </option>
                    ))}
                  </select>
                </label>
                {Boolean(editing.f.info.versions?.length) && (
                  <label>
                    {t("Saved versions")}
                    <select value={versionId} onChange={(e) => setVersionId(e.target.value)}>
                      <option value="">—</option>
                      {[...editing.f.info.versions].reverse().map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name ? v.name + " · " : ""}
                          {date(v.date)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={l.busy || !versionId}
                      onClick={() => l.task(() => l.openEntry(editing.f, editing.index, versionId))}
                    >
                      {t("Open this version")}
                    </button>
                  </label>
                )}
                <div>
                  <button
                    type="button"
                    disabled={l.busy || target === editing.f.rel.split("/").slice(0, -1).join("/")}
                    onClick={() =>
                      l.task(async () => {
                        await l.moveEntry(editing.f, target);
                        changeDir(target);
                      })
                    }
                  >
                    {t("Move project")}
                  </button>{" "}
                  <button className="lib-primary" disabled={l.busy}>
                    {t("Save")}
                  </button>{" "}
                  <button type="button" onClick={() => setEditing(null)}>
                    {t("Cancel")}
                  </button>
                </div>
              </form>
            )}
            {rows.length ? (
              <div className="lib-table">
                <table>
                  <thead>
                    <tr>
                      {[
                        t("Tree name"),
                        t("Created"),
                        t("Modified"),
                        t("Tips"),
                        t("Datasets"),
                        t("Actions"),
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ f, tree, index }) => (
                      <tr key={f.rel + "#" + index}>
                        <td>
                          <button
                            className="lib-tree-name"
                            disabled={l.busy || !f.info}
                            onClick={() => l.task(() => l.openEntry(f, index))}
                          >
                            {tree.name}
                            <ChevronsRight size={14} />
                          </button>
                          {tree.description && <p>{tree.description}</p>}
                          <small>{f.rel}</small>
                        </td>
                        <td>{date(f.info?.created)}</td>
                        <td>{date(f.info?.modified)}</td>
                        <td>{tree.leaves?.toLocaleString(language) ?? "—"}</td>
                        <td>
                          {f.info?.count ?? "—"}
                          <small>{f.info?.types?.join(" · ")}</small>
                        </td>
                        <td>
                          <div className="lib-row-actions">
                            <button
                              aria-label={t("Edit details") + " · " + tree.name}
                              title={t("Edit details")}
                              disabled={!f.info || l.busy}
                              onClick={() => {
                                setTarget(f.rel.split("/").slice(0, -1).join("/"));
                                setEditing({ f, tree, index });
                                setVersionId("");
                                setName(tree.name);
                                setDescription(tree.description);
                              }}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              aria-label={t("Export") + " · " + tree.name}
                              title={t("Export BBA project")}
                              disabled={l.busy || !f.info}
                              onClick={() => l.task(() => l.exportEntry(f))}
                            >
                              <Download size={15} />
                            </button>
                            <button
                              className="lib-delete"
                              aria-label={t("Delete tree") + " · " + tree.name}
                              title={t("Delete tree")}
                              disabled={l.busy || !f.info}
                              onClick={() => setDeleting({ f, tree, index })}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="lib-empty">
                {query ? t("No matching trees") : t("Import a tree or BBA project to this folder.")}
              </p>
            )}
          </section>
        </div>
      )}
      <Modal
        destroyOnHidden
        open={Boolean(deleting)}
        title={t("Delete tree")}
        okText={t("Delete tree")}
        okButtonProps={{ danger: true }}
        cancelText={t("Cancel")}
        confirmLoading={l.busy}
        onCancel={() => { if (!l.busy) setDeleting(null); }}
        onOk={() => l.task(async () => {
          const { f, index } = deleting;
          setDeleting(null);
          await l.deleteTree(f, index);
          if (editing?.f.rel === f.rel) setEditing(null);
        })}
      >
        {deleting && (
          <div style={{ overflowWrap: "anywhere" }}>
            <strong>{deleting.tree.name}</strong>
            <div>{deleting.f.rel}</div>
            <p>{deleting.f.info.trees.length === 1
              ? t("The BBA file and all its saved versions will move to the system Trash.")
              : t("Only this tree will be removed from the current project. Other trees and saved versions will be kept.")}</p>
            <p>{t("If this folder is synced, the change will also apply to your other devices.")}</p>
          </div>
        )}
      </Modal>
      {dating && <DatingDialog library={l} close={()=>setDating(false)}
        reconcile={tree=>{setDatedTree(tree);setDating(false);setReconciling(true);}} />}
      {reconciling && <ReconcileDialog library={l} initialSpecies={datedTree}
        close={()=>{setReconciling(false);setDatedTree(null);}} />}
    </main>
  );
}
