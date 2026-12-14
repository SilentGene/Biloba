import { useFinderOpen } from "./useFinderOpen.js";
import { t } from "../i18nCore.js";
import { useEffect, useRef, useState } from "react";
import { projectFromEditor } from "../state/projectEditor.js";
import { archiveText, archiveWithHistory, asProject, catalogInfo, finderKind, importKind, libraryInfo, planTreeDeletion, projectInfo, stem } from "./project.js";
import { unpackVersions, checkpoint, editVersion } from "./versions.js";
import { projectToToml, readProjectToml } from "../io/projectFile.js";

export function useTreeLibrary({
  loadRaw,
  closeTreeTab,
  removeRecentFile,
  activeTree,
  currentFileTrees,
  editorState,
  dispatchEditor,
  canvasViewportStore,
  setStatus,
  showCanvasError,
}) {
  const api = window.biloba?.library;
  const [home, setHome] = useState(Boolean(api)),
    [root, setRoot] = useState(""),
    [dir, setDir] = useState("");
  const [files, setFiles] = useState([]),
    [folders, setFolders] = useState([]),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const editingHistory = useRef(false);
  const running = useRef(false),
    records = useRef(new Map()),
    pending = useRef(null);
  const catalogRef = useRef(new Map());
  const presentRef = useRef(editorState.present);
  presentRef.current = editorState.present;
  const full = (rel) => root.replace(/\/$/, "") + "/" + rel;
  useFinderOpen({
    ready: Boolean(api && root && !busy && !historyBusy),
    onError: (message) => {
      setError(message);
      showCanvasError(message);
    },
    open: async (path) => {
      // The library listing may still be loading, or a cloud sync may have
      // added this file since the last scan. Read managed projects in place.
      const prefix = root.replace(/\/$/, "") + "/";
      if (/\.bba$/i.test(path) && path.startsWith(prefix)) {
        const rel = path.slice(prefix.length);
        const present = presentRef.current;
        const tabs = present.treeTabs.filter(tab => tab.filePath === path);
        if (tabs.length) {
          const target = tabs.find(tab => tab.id === present.activeTreeId) || tabs[0];
          dispatchEditor({ type: "navigate", update: state => ({ ...state, activeTreeId: target.id }) });
          setHome(false);
          return;
        }
        await openEntry(catalogRef.current.get(rel) || { rel });
        return;
      }
      const payloads = await window.biloba.readFiles([path]);
      await importFiles(payloads, "finder");
    },
  });
  async function refresh() {
    const cached = catalogRef.current;
    const known = Object.fromEntries([...cached].map(([rel, e]) => [rel, e.revision]));
    const listing = await api.list(known);
    const catalog = [];
    for (const e of listing.files) {
      const previous = cached.get(e.rel);
      if (previous && previous.revision === e.revision) {
        catalog.push(previous);
        continue;
      }
      try {
        const info = await catalogInfo(e, api.read);
        catalog.push({ ...e, info });
      } catch (problem) {
        catalog.push({ ...e, problem: String(problem) });
      }
    }
    catalogRef.current = new Map(catalog.filter((e) => e.info).map((e) => [e.rel, e]));
    setFiles(catalog);
    setFolders(listing.folders);
    setDir((previous) => (listing.folders.includes(previous) ? previous : ""));
  }
  useEffect(() => {
    if (!api) return;
    (async () => {
      const saved = await api.getRoot();
      if (saved) {
        setRoot(saved);
        await refresh();
      }
    })().catch((e) => setError(String(e)));
    // The native service instance stays the same throughout a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);
  useEffect(() => {
    if (!api || !root || !home) return;
    const check = () => {
      if (!document.hidden && !running.current) task(refresh);
    };
    const timer = window.setInterval(check, 10000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
    // The catalog is read directly from the configured folder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, root, home]);
  async function task(fn) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(String(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function choose() {
    const value = await api.choose();
    if (!value) return;
    catalogRef.current = new Map();
    setRoot(value);
    setDir("");
    setFiles([]);
    setFolders([]);
    await refresh();
  }
  async function readEntry(entry) {
    const doc = await api.read(entry.rel);
    const { body, versions } = unpackVersions(doc.content);
    const project = readProjectToml(body);
    const meta = libraryInfo(doc.content) || entry.info || projectInfo(project);
    return { doc, project, meta, body, versions };
  }
  async function openEntry(entry, index = 0, versionId = null) {
    const { doc, meta, body, versions } = await readEntry(entry);
    if (versionId && doc.revision !== entry.revision) throw Error(t("Refresh and reopen the project"));
    const record = { info: meta, versions, rel: entry.rel, revision: doc.revision };
    await loadVersion(record, index, body, versionId);
  }
  async function loadVersion(record, index, body, versionId) {
    const { rel, versions, info } = record;
    const selected = versionId && versions.find((version) => version.id === versionId);
    if (versionId && !selected) throw Error(t("Version unavailable"));
    // Only add a recovery point if this state isn't already available in the list.
    const backup = selected && !versions.some((version) => version.text === body);
    const path = full(rel);
    await loadRaw(
      [
        {
          name: rel.split("/").pop(),
          path,
          ext: ".bba",
          content: selected ? selected.text : body,
          libraryTree: index,
          libraryNames: selected ? info.trees.map((tree) => tree.name) : undefined,
          restoredVersion: Boolean(selected),
        },
      ],
      "project",
    );
    records.current.set(path, { ...record, versions: backup ? [...versions, checkpoint(body, info, "")] : versions });
    setHome(false);
    setError("");
  }
  async function importFiles(payloads, hint = "auto", openInEditor = true) {
    if (!api) return loadRaw(payloads, hint);
    if (!root) throw Error(t("Choose library location"));
    let added = false;
    try {
      for (const file of payloads) {
        const kind = hint === "finder" ? finderKind(file) : importKind(file, hint);
        if (kind === "dataset") {
          if (home) throw Error(t("Open a tree first"));
          await loadRaw([file], "dataset");
          continue;
        }
        const relative = file.path?.startsWith(root.replace(/\/$/, "") + "/")
          ? file.path.slice(root.replace(/\/$/, "").length + 1)
          : "";
        if (kind === "bba" && relative && files.some((f) => f.rel === relative)) {
          if (openInEditor) await openEntry(files.find((f) => f.rel === relative));
          continue;
        }
        const project = asProject(file, kind);
        const previous = kind === "bba" ? libraryInfo(file.content) : null;
        const info = projectInfo(project, previous, previous?.modified || new Date().toISOString());
        const entry = await api.write({
          dir,
          stem: stem(file.name.replace(/\.[^.]+$/, "")),
          rel: null,
          expected: null,
          content: archiveText(project, info, kind === "bba" ? unpackVersions(file.content).versions : []),
        });
        added = true;
        if (openInEditor) await openEntry({ ...entry, info });
      }
    } finally {
      if (added) await refresh();
    }
  }
  function snapshot() {
    const project = projectFromEditor(
      editorState.present,
      currentFileTrees.length ? currentFileTrees : [activeTree],
    );
    const view = canvasViewportStore?.get();
    if (view) project.settings = { ...project.settings, treeX: view.x, treeY: view.y, treeZoom: view.scale };
    return project;
  }
  const activeRecord = records.current.get(activeTree?.filePath);
  async function openVersion(versionId) {
    if (!activeRecord || pending.current || editingHistory.current) return;
    try {
      if (activeTree.filePath !== full(activeRecord.rel)) throw Error(t("Save a copy before changing libraries"));
      const current = snapshot();
      await loadVersion(activeRecord, current.activeTree, projectToToml(current), versionId);
    } catch (error) {
      showCanvasError(String(error));
    }
  }
  async function updateVersion(id, change) {
    if (!activeRecord || pending.current || editingHistory.current) return false;
    editingHistory.current = true;
    setHistoryBusy(true);
    try {
      const { rel, revision } = activeRecord;
      const path = full(rel);
      if (activeTree.filePath !== path) throw Error(t("Save a copy before changing libraries"));
      // Retain any recovery points created by switching versions in this session.
      const versions = editVersion(activeRecord.versions, id, change);
      const doc = await api.read(rel);
      if (doc.revision !== revision || records.current.get(path) !== activeRecord)
        throw Error(t("Refresh and reopen the project"));
      // Only rewrite history. The saved project and the editor's unsaved state can differ.
      const { body } = unpackVersions(doc.content);
      const info = { ...activeRecord.info, modified: new Date().toISOString() };
      const entry = await api.write({
        dir: "", stem: "", rel, expected: revision,
        content: archiveWithHistory(body, info, versions),
      });
      records.current.set(path, { info, versions, rel, revision: entry.revision });
      setStatus(change.type === "delete" ? t("Version deleted") : t("Version renamed"));
      return true;
    } catch (error) {
      showCanvasError(String(error));
      return false;
    } finally {
      editingHistory.current = false;
      setHistoryBusy(false);
    }
  }
  async function doSave(copy, versionName) {
    if (!activeTree) return false;
    const old = records.current.get(activeTree.filePath),
      project = snapshot(),
      info = projectInfo(project, old?.info);
    const versions = [...(old?.versions || [])];
    if (versionName !== undefined) versions.push(checkpoint(projectToToml(project), info, versionName));
    const content = archiveText(project, info, versions);
    if (copy) {
      const saved = await api.export(content, stem(activeTree.name) + ".bba");
      if (saved) setStatus(t("Saved {name}", { name: stem(activeTree.name) + ".bba" }));
      return saved;
    }
    if (old && activeTree.filePath !== full(old.rel)) throw Error(t("Save a copy before changing libraries"));
    const renamed =
      old &&
      old.info.trees.findIndex(
        (tree, i) => project.trees[i] && tree.name !== project.trees[i].name,
      );
    const renameTo = old && renamed >= 0 ? stem(project.trees[renamed].name) : null;
    const entry = await api.write({
      dir,
      renameTo,
      stem: stem(activeTree.name),
      rel: old?.rel || null,
      expected: old?.revision || null,
      content,
    });
    const path = full(entry.rel);
    if (old) records.current.delete(activeTree.filePath);
    records.current.set(path, { info, versions, rel: entry.rel, revision: entry.revision });
    for (const tab of currentFileTrees.length ? currentFileTrees : [activeTree])
      dispatchEditor({
        type: "sync-tree-file",
        treeId: tab.id,
        file: { fileName: entry.rel.split("/").pop(), filePath: path, fileFormat: "bba" },
        markSaved: presentRef.current === editorState.present,
      });
    setStatus(t("Saved {name}", { name: entry.rel }));
    return true;
  }
  async function save(copy = false, versionName) {
    if (editingHistory.current) return false;
    if (pending.current) {
      if (copy || versionName !== undefined) return false;
      return pending.current;
    }
    const operation = doSave(copy, versionName).catch((e) => {
      setError(String(e));
      showCanvasError(String(e));
      return false;
    });
    pending.current = operation;
    try {
      return await operation;
    } finally {
      pending.current = null;
    }
  }
  async function showHome() {
    if (currentFileTrees.some((t) => t.isDirty) && !(await save())) return;
    setHome(true);
    setError("");
    await task(refresh);
  }
  async function editInfo(entry, index, name, description) {
    const { doc, project, meta, versions } = await readEntry(entry);
    if (doc.revision !== entry.revision) throw Error(t("Refresh and reopen the project"));
    name = name.trim();
    if (!name) throw Error(t("Invalid project name"));
    if (project.trees.some((t, i) => i !== index && t.name === name))
      throw Error(t("Use a different tree name"));
    const renameTo = project.trees[index].name === name ? null : stem(name);
    project.trees[index].name = name;
    const info = projectInfo(project, meta);
    info.trees[index].description = description;
    const saved = await api.write({
      dir: "",
      stem: "",
      renameTo,
      rel: entry.rel,
      expected: doc.revision,
      content: archiveText(project, info, versions),
    });
    const path = full(saved.rel);
    records.current.delete(full(entry.rel));
    records.current.set(path, { info, versions, rel: saved.rel, revision: saved.revision });
    editorState.present.treeTabs
      .filter((tab) => tab.filePath === full(entry.rel))
      .forEach((tab, i) =>
        dispatchEditor({
          type: "sync-tree-file",
          treeId: tab.id,
          file: { filePath: path, fileName: saved.rel.split("/").pop(), ...(i === index ? { name } : {}) },
        }),
      );
    await refresh();
  }
  async function deleteTree(entry, index) {
    const path = full(entry.rel);
    const tabs = presentRef.current.treeTabs.filter((tab) => tab.filePath === path);
    if (tabs.some((tab) => tab.isDirty)) throw Error(t("Save changes to this project before deleting a tree."));
    const { doc, project, versions } = await readEntry(entry);
    if (doc.revision !== entry.revision) throw Error(t("Refresh and reopen the project"));
    const plan = planTreeDeletion(entry, index, project, versions);
    if (plan.trash) {
      await api.trash(entry.rel, doc.revision);
      removeRecentFile(path);
    } else {
      await api.write({
        dir: "", stem: "", rel: entry.rel, expected: doc.revision, content: plan.content,
      });
    }
    // Drop the cached file and its undo stack so a later save cannot resurrect the tree.
    if (tabs.length) closeTreeTab(tabs[0].id);
    records.current.delete(path);
    catalogRef.current.delete(entry.rel);
    await refresh();
  }
  async function moveEntry(entry, target) {
    const moved = await api.move(entry.rel, target, entry.revision);
    const oldPath = full(entry.rel),
      path = full(moved.rel);
    const old = records.current.get(oldPath);
    records.current.delete(oldPath);
    if (old)
      records.current.set(path, { ...old, rel: moved.rel, revision: moved.revision, info: entry.info });
    for (const tab of editorState.present.treeTabs.filter((t) => t.filePath === oldPath))
      dispatchEditor({
        type: "sync-tree-file",
        treeId: tab.id,
        file: { filePath: path, fileName: path.split("/").pop(), fileFormat: "bba" },
        markSaved: true,
      });
    await refresh();
  }
  async function exportEntry(entry) {
    const { doc } = await readEntry(entry);
    await api.export(doc.content, entry.rel.split("/").pop());
  }
  return {
    enabled: Boolean(api),
    home,
    root,
    dir,
    setDir,
    files,
    folders,
    error,
    busy,
    task,
    choose,
    refresh,
    readEntry,
    openEntry,
    versions: activeRecord?.versions || [],
    openVersion,
    updateVersion,
    historyBusy,
    importFiles,
    save,
    showHome,
    editInfo,
    deleteTree,
    moveEntry,
    exportEntry,
    createFolder: async (name) => {
      await api.mkdir(dir, name);
      await refresh();
    },
  };
}
