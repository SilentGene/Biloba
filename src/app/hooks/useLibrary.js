import { useEffect, useMemo, useRef, useState } from "react";
import { exampleCollectionName, findExample, isExamplePath } from "../../examples.js";
import { useLanguage } from "../../i18n.jsx";
import { t } from "../../i18nCore.js";
import { hasNewExamples, rememberExamples, restoreExamples } from "../../exampleUpdates.js";
import { isGitHubPath } from "../../io/githubPaths.js";
import { isProjectPath } from "../../io/librarySearch.js";
import { projectDatasetTypes } from "../../io/projectDatasetTypes.js";
import { readProjectNotes } from "../../io/projectFile.js";
import {
  backedUpCollections,
  backupDue,
  libraryBackupName,
  normalizeBackupSettings,
  readBackupSettings,
  writeBackupSettings
} from "../../io/libraryBackup.js";
import {
  addCollection,
  addFilesToCollection,
  appendCollections,
  emptyLibrary,
  filePathKey,
  moveCollection,
  noteFileOpened,
  parseLibrary,
  relocateFile,
  removeCollection,
  removeFileFromCollection,
  renameCollection,
  serializeLibrary
} from "../../io/library.js";
import {
  normalizeRecentFiles,
  readRecentFiles,
  relocateRecentFile,
  writeRecentFiles
} from "../../io/recentFiles.js";

// The library a new user starts with: one collection, Examples, holding the examples of
// examples.js. Its name is translated when it is made; after that it is the user's.
function examplesLibrary() {
  return restoreExamples(emptyLibrary(), t(exampleCollectionName));
}

// Tauri rejects with the Rust error text, a plain string.
function errorText(error) {
  return error?.message || String(error);
}

// What the Library window (LibraryDialog) and the start page show: the recent files and, in the
// desktop app, the user's collections (io/library.js), kept in library.json by
// src-tauri/src/library.rs. The web version keeps no collections (`libraryAvailable` is false):
// it shows the Examples collection, which cannot be changed there.
export function useLibrary({ showCanvasError, showCanvasWarning, setStatus }) {
  const storage = typeof window === "undefined" ? null : window.biloba?.library || null;
  const { language } = useLanguage();
  // The web version's Examples collection follows the language, as it is not the user's.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const webLibrary = useMemo(() => (storage ? null : examplesLibrary()), [language]);
  const [recentFiles, setRecentFiles] = useState(readRecentFiles);
  const [library, setLibrary] = useState(emptyLibrary);
  // loading → ready, or error when library.json could not be read (nothing is written then,
  // so the file is not replaced by an empty library).
  const [libraryStatus, setLibraryStatus] = useState(storage ? "loading" : "unavailable");
  const [libraryPath, setLibraryPath] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  // Paths (filePathKey) of files that no longer exist where Recent or a collection expects them.
  const [missingPaths, setMissingPaths] = useState(() => new Set());
  const libraryRef = useRef(library);
  const statusRef = useRef(libraryStatus);
  const writeQueueRef = useRef(Promise.resolve());

  useEffect(() => {
    if (!storage) return undefined;
    let cancelled = false;
    storage.read()
      .then((result) => {
        if (cancelled) return;
        // No library.json yet (the first start, or the old one was set aside): the library starts
        // with the Examples collection. The file is written at the first change, so a deleted
        // Examples collection does not come back.
        const loaded = result.content == null ? examplesLibrary() : parseLibrary(result.content);
        libraryRef.current = loaded;
        statusRef.current = "ready";
        setLibrary(loaded);
        setLibraryPath(result.path || "");
        setLibraryStatus("ready");
        // An update that brought new examples puts all of them back into the Examples collection.
        if (result.content == null) rememberExamples();
        else if (hasNewExamples()) {
          changeLibrary((current) => restoreExamples(current, t(exampleCollectionName)), rememberExamples);
        }
        if (result.setAside) {
          showCanvasWarning(
            t("The library could not be read, so a new one was started"),
            t("The old file was kept as {path}", { path: result.setAside })
          );
        }
      })
      .catch((error) => {
        if (cancelled) return;
        statusRef.current = "error";
        setLibraryStatus("error");
        showCanvasError(t("Could not read the library: {message}", { message: errorText(error) }));
      });
    return () => {
      cancelled = true;
    };
    // Runs once on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Applies a change (a function of io/library.js) and saves the result; writes run one after
  // another so the last change is the one kept. onSaved is called once the library holds the change.
  function changeLibrary(change, onSaved) {
    if (!storage || statusRef.current !== "ready") return false;
    const current = libraryRef.current;
    const next = change(current);
    if (next === current) {
      onSaved?.();
      return false;
    }
    libraryRef.current = next;
    setLibrary(next);
    const text = serializeLibrary(next);
    writeQueueRef.current = writeQueueRef.current
      .then(() => storage.write(text))
      .then(() => onSaved?.())
      .catch((error) => showCanvasError(t("Could not save the library: {message}", { message: errorText(error) })));
    return true;
  }

  function changeRecentFiles(change) {
    setRecentFiles((items) => {
      const next = normalizeRecentFiles(change(items));
      writeRecentFiles(next);
      return next;
    });
  }

  function markFound(path) {
    const key = filePathKey(path);
    setMissingPaths((paths) => {
      if (!paths.has(key)) return paths;
      const next = new Set(paths);
      next.delete(key);
      return next;
    });
  }

  // A file was opened or saved: first in Recent, and its details updated in every collection.
  function rememberRecentFile(file, type, options = {}) {
    if (!file?.path) return;
    const info = {
      path: file.path,
      name: file.name || file.path.split(/[\\/]/).pop() || file.path,
      type,
      nodeCount: Number.isFinite(options.nodeCount) ? options.nodeCount : null,
      leafCount: Number.isFinite(options.leafCount) ? options.leafCount : null
    };
    changeRecentFiles((items) => [{ ...info, openedAt: new Date().toISOString() }, ...items]);
    changeLibrary((current) => noteFileOpened(current, info));
    markFound(file.path);
  }

  function removeRecentFile(path) {
    changeRecentFiles((items) => items.filter((item) => item.path !== path));
  }

  // Which listed files are gone (desktop only; asked when the Library is shown). An example is
  // gone when Biloba no longer has it.
  async function refreshMissingPaths() {
    if (!storage) return;
    const paths = [...new Map(
      [...recentFiles.map((file) => file.path), ...libraryRef.current.collections.flatMap((collection) => collection.files.map((file) => file.path))]
        .map((path) => [filePathKey(path), path])
    ).values()];
    const goneExamples = paths.filter((path) => isExamplePath(path) && !findExample(path));
    const diskPaths = paths.filter((path) => !isExamplePath(path));
    if (!diskPaths.length) {
      setMissingPaths(new Set(goneExamples.map(filePathKey)));
      return;
    }
    try {
      const exists = await storage.pathsExist(diskPaths);
      setMissingPaths(new Set([...goneExamples, ...diskPaths.filter((_, index) => !exists[index])].map(filePathKey)));
    } catch {
      // Unknown: nothing is marked; opening a missing file still reports it.
    }
  }

  // Returns the new collection's id, or null for an empty name.
  function createCollection(name) {
    const id = crypto.randomUUID();
    return changeLibrary((current) => addCollection(current, name, { id })) ? id : null;
  }

  function renameLibraryCollection(id, name) {
    changeLibrary((current) => renameCollection(current, id, name));
  }

  function deleteLibraryCollection(id) {
    const collection = libraryRef.current.collections.find((item) => item.id === id);
    if (changeLibrary((current) => removeCollection(current, id)) && collection) {
      setStatus(t("Deleted collection {name}", { name: collection.name }));
    }
  }

  function moveLibraryCollection(id, toIndex) {
    changeLibrary((current) => moveCollection(current, id, toIndex));
  }

  function addToCollection(id, files) {
    changeLibrary((current) => addFilesToCollection(current, id, files));
  }

  function removeFromCollection(id, path) {
    changeLibrary((current) => removeFileFromCollection(current, id, path));
  }

  // Adds files picked on disk to a collection without opening them.
  async function addPickedFilesToCollection(id) {
    if (!window.biloba?.pickFilePaths) return;
    try {
      const paths = await window.biloba.pickFilePaths();
      if (!paths.length) return;
      addToCollection(id, paths.map((path) => ({ path })));
      paths.forEach(markFound);
    } catch (error) {
      showCanvasError(t("Could not add files: {message}", { message: errorText(error) }));
    }
  }

  // The user points a missing file at where it is now; Recent and every collection follow.
  async function locateFile(oldPath) {
    if (!window.biloba?.pickFilePaths) return;
    try {
      const [path] = await window.biloba.pickFilePaths({ multiple: false });
      if (!path) return;
      const file = { path, name: path.split(/[\\/]/).pop() || path };
      changeRecentFiles((items) => relocateRecentFile(items, oldPath, file));
      changeLibrary((current) => relocateFile(current, oldPath, file));
      markFound(oldPath);
      markFound(path);
    } catch (error) {
      showCanvasError(t("Could not locate the file: {message}", { message: errorText(error) }));
    }
  }

  function revealLibrary() {
    storage?.reveal().catch((error) => showCanvasError(t("Could not show the library file: {message}", { message: errorText(error) })));
  }

  // Files on this computer can be shown in the file manager; examples and GitHub files cannot.
  function canRevealFile(path) {
    return Boolean(storage?.revealFile) && !isExamplePath(path) && !isGitHubPath(path);
  }

  function revealFile(path) {
    if (!canRevealFile(path)) return;
    storage.revealFile(path).catch((error) => showCanvasError(t("Could not show the file: {message}", { message: errorText(error) })));
  }

  // A zip of these collections (io/libraryArchive.js) with a copy of each of their files: local
  // files, files on GitHub (needs the GitHub sign-in) and the examples.
  // Resolves to { bytes, fileCount, unread, githubUnread }.
  async function buildArchive(collections) {
    const { archivedPaths, buildLibraryArchive } = await import("../../io/libraryArchive.js");
    const current = { collections };
    const paths = archivedPaths(current);
    const reads = await Promise.allSettled(paths.map(async (path) => {
      if (isExamplePath(path)) {
        const example = findExample(path);
        if (!example) throw new Error("Biloba no longer has this example");
        return example.load();
      }
      return (await window.biloba.readFiles([path]))[0]?.content;
    }));
    const contents = new Map();
    reads.forEach((read, index) => {
      if (read.status === "fulfilled" && typeof read.value === "string") contents.set(filePathKey(paths[index]), read.value);
    });
    const { bytes, fileCount } = buildLibraryArchive(current, contents);
    return {
      bytes,
      fileCount,
      unread: paths.length - fileCount,
      githubUnread: paths.some((path, index) => isGitHubPath(path) && reads[index].status === "rejected")
    };
  }

  // Backup: a zip of the collections with these ids (in list order), saved where the user
  // chooses. Resolves to whether the zip was saved.
  async function exportLibraryArchive(collectionIds) {
    if (!storage?.saveArchive || statusRef.current !== "ready") return false;
    try {
      const { libraryArchiveName } = await import("../../io/libraryArchive.js");
      const chosen = new Set(collectionIds);
      const { bytes, fileCount, unread, githubUnread } = await buildArchive(
        libraryRef.current.collections.filter((collection) => chosen.has(collection.id))
      );
      const saved = await storage.saveArchive(bytes, libraryArchiveName());
      if (!saved) return false;
      setStatus(t("Backed up the library with {count} files to {path}", { count: fileCount, path: saved }));
      if (unread) {
        showCanvasWarning(
          t("{count} files of the library could not be read and were left out of the zip file", { count: unread }),
          githubUnread
            ? t("Their entries keep their paths. Files on GitHub can be copied only while you are signed in to GitHub.")
            : t("Their entries keep their paths.")
        );
      }
      return true;
    } catch (error) {
      showCanvasError(t("Could not back up the library: {message}", { message: errorText(error) }));
      return false;
    }
  }

  // Automatic backups (io/libraryBackup.js): off until the user switches them on and picks a
  // folder. While on, a backup of the collections ticked in the Backup dialog is made at the start once one is due, and
  // checked again every hour while Biloba runs. After a failure no more are tried until Biloba
  // starts again, so a missing folder is reported once.
  const [backupSettings, setBackupSettingsState] = useState(readBackupSettings);
  const backupSettingsRef = useRef(backupSettings);
  const backupRunningRef = useRef(false);
  const backupFailedRef = useRef(false);

  function changeBackupSettings(change) {
    const next = normalizeBackupSettings({ ...backupSettingsRef.current, ...change });
    backupSettingsRef.current = next;
    setBackupSettingsState(next);
    writeBackupSettings(next);
    if ("enabled" in change || "folder" in change) backupFailedRef.current = false;
    return next;
  }

  // Switching on asks for the folder first; cancelling leaves them off.
  async function setAutoBackup(enabled) {
    if (!enabled) {
      changeBackupSettings({ enabled: false });
      return;
    }
    const folder = backupSettingsRef.current.folder || await chooseBackupFolder();
    if (!folder) return;
    changeBackupSettings({ enabled: true, folder });
    runDueBackup();
  }

  // Resolves to the picked folder (and keeps it), or "" when cancelled.
  async function chooseBackupFolder() {
    if (!storage?.pickFolder) return "";
    const folder = await storage.pickFolder(t("Choose the folder for automatic backups")).catch(() => null);
    if (!folder) return "";
    changeBackupSettings({ folder, lastBackup: null });
    return folder;
  }

  async function runDueBackup() {
    const settings = backupSettingsRef.current;
    if (!storage?.backup || statusRef.current !== "ready" || backupRunningRef.current || backupFailedRef.current) return;
    const collections = backedUpCollections(libraryRef.current, settings);
    if (!backupDue(settings) || !collections.length) return;
    backupRunningRef.current = true;
    try {
      const { bytes, fileCount } = await buildArchive(collections);
      const path = await storage.backup(settings.folder, libraryBackupName(), bytes, settings.keep);
      changeBackupSettings({ lastBackup: new Date().toISOString() });
      setStatus(t("Backed up the library with {count} files to {path}", { count: fileCount, path }));
    } catch (error) {
      backupFailedRef.current = true;
      showCanvasWarning(
        t("Could not back up the library: {message}", { message: errorText(error) }),
        t("Automatic backups are tried again when Biloba starts. Check the folder in Library → Backup library.")
      );
    } finally {
      backupRunningRef.current = false;
    }
  }

  useEffect(() => {
    if (!storage?.backup || libraryStatus !== "ready") return undefined;
    runDueBackup();
    const timer = setInterval(runDueBackup, 60 * 60 * 1000);
    return () => clearInterval(timer);
    // runDueBackup reads everything through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryStatus]);

  // Import, step 1: the user picks a library zip, which is read. Resolves to
  // { library, files, fileName } (readLibraryArchive), or null when cancelled or unreadable.
  async function readLibraryArchiveFile() {
    if (!storage?.pickArchive || statusRef.current !== "ready") return null;
    try {
      const picked = await storage.pickArchive();
      if (!picked) return null;
      const { readLibraryArchive } = await import("../../io/libraryArchive.js");
      return { ...readLibraryArchive(picked.bytes), fileName: picked.path.split(/[\\/]/).pop() || "" };
    } catch (error) {
      showCanvasError(t("Could not import the library: {message}", { message: t(errorText(error)) }));
      return null;
    }
  }

  // Import, step 2: its trees are written into a new folder where the user chooses, and its
  // collections replace the current ones or are added after them (mode "replace" / "append").
  // Resolves to whether it was imported.
  async function importLibraryArchive(archive, mode) {
    if (!storage?.unpack || statusRef.current !== "ready") return false;
    try {
      const { resolveArchivedPaths } = await import("../../io/libraryArchive.js");
      const unpacked = new Map();
      let folder = "";
      if (archive.files.length) {
        const parent = await storage.pickFolder(t("Choose where to put the trees of the library"));
        if (!parent) return false;
        const name = archive.fileName.replace(/\.zip$/i, "") || "Biloba_library";
        const result = await storage.unpack(parent, name, archive.files);
        archive.files.forEach((file, index) => unpacked.set(file.name, result.paths[index]));
        folder = result.folder;
      }
      const imported = resolveArchivedPaths(archive.library, unpacked);
      changeLibrary((current) => (mode === "replace" ? imported : appendCollections(current, imported)));
      const count = imported.collections.length;
      setStatus(folder
        ? t("Imported {count} collections; their trees are in {path}", { count, path: folder })
        : t("Imported {count} collections", { count }));
      refreshMissingPaths();
      return true;
    } catch (error) {
      showCanvasError(t("Could not import the library: {message}", { message: errorText(error) }));
      return false;
    }
  }

  // The dataset types of the TOML projects of the Library, by filePathKey: { modified, types }.
  // Asked each time the Library is shown; the desktop app reads only files changed since.
  const [datasetTypes, setDatasetTypes] = useState(() => new Map());
  const datasetTypesRef = useRef(datasetTypes);

  async function refreshDatasetTypes(paths) {
    const seen = new Set();
    const unique = paths.filter((path) => {
      const key = filePathKey(path);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const known = datasetTypesRef.current;
    const local = unique.filter((path) => isProjectPath(path) && !isExamplePath(path) && !isGitHubPath(path));
    const examples = unique.filter((path) => isProjectPath(findExample(path)?.fileName) && !known.has(filePathKey(path)));
    const updates = new Map();
    if (local.length && storage?.datasetTypes) {
      const scans = await storage.datasetTypes(local.map((path) => ({ path, modified: known.get(filePathKey(path))?.modified ?? null })))
        .catch(() => null);
      scans?.forEach((scan, index) => {
        const key = filePathKey(local[index]);
        if (!scan) updates.set(key, null);
        else if (scan.types) updates.set(key, { modified: scan.modified, types: scan.types });
      });
    }
    for (const path of examples) {
      const text = await findExample(path).load().catch(() => "");
      updates.set(filePathKey(path), { modified: null, types: projectDatasetTypes(text) });
    }
    if (!updates.size) return;
    const next = new Map(datasetTypesRef.current);
    updates.forEach((value, key) => (value ? next.set(key, value) : next.delete(key)));
    datasetTypesRef.current = next;
    setDatasetTypes(next);
  }

  // The notes of the TOML projects among these paths, by filePathKey, for the Library's search:
  // local files from the start of the file (desktop app), examples from the app. Files on GitHub
  // are not read, as that needs the network.
  async function readLibraryNotes(paths) {
    const notes = new Map();
    const examples = paths.filter((path) => isProjectPath(findExample(path)?.fileName));
    const local = paths.filter((path) => isProjectPath(path) && !isExamplePath(path) && !isGitHubPath(path));
    if (local.length && storage?.fileHeads) {
      const heads = await storage.fileHeads(local).catch(() => []);
      local.forEach((path, index) => notes.set(filePathKey(path), readProjectNotes(heads[index] || "")));
    }
    for (const path of examples) {
      const text = await findExample(path).load().catch(() => "");
      notes.set(filePathKey(path), readProjectNotes(text));
    }
    return notes;
  }

  return {
    addPickedFilesToCollection,
    addToCollection,
    autoBackupAvailable: Boolean(storage?.backup) && libraryStatus === "ready",
    backupSettings,
    canRevealFile,
    changeBackupSettings,
    chooseBackupFolder,
    createCollection,
    datasetTypes,
    deleteLibraryCollection,
    exportLibraryArchive,
    importLibraryArchive,
    library: webLibrary || library,
    libraryAvailable: Boolean(storage) && libraryStatus === "ready",
    libraryOpen,
    libraryPath,
    libraryStatus,
    locateFile,
    missingPaths,
    moveLibraryCollection,
    readLibraryArchiveFile,
    readLibraryNotes,
    recentFiles,
    refreshDatasetTypes,
    refreshMissingPaths,
    rememberRecentFile,
    removeFromCollection,
    removeRecentFile,
    renameLibraryCollection,
    revealFile,
    revealLibrary,
    setAutoBackup,
    setLibraryOpen
  };
}
