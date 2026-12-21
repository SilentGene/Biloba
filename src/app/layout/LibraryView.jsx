import { Button, Checkbox, Input, Popconfirm, Popover } from "antd";
import {
  BookOpen,
  Clock,
  FileSearch,
  FileText,
  Folder,
  FolderCog,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Pencil,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X
} from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAppContext } from "../AppContext.js";
import { LibraryArchiveButtons } from "./LibraryArchive.jsx";
import { findExample, isExamplePath } from "../../examples.js";
import { collectionsWithFile, filePathKey, findCollection, sortedCollectionFiles } from "../../io/library.js";
import { highlightParts, libraryFiles, searchLibrary, searchTerms } from "../../io/librarySearch.js";
import { DatasetTypeSymbols } from "../../ui/DatasetTypeSymbols.jsx";
import {
  abbreviateRecentFolderPath, formatLeafCount, formatRecentOpenedDate, libraryRecentLength, recentFileFolderPath,
  shownRecentFiles, splitFolderPath, startRecentLength
} from "../../io/recentFiles.js";

// The Library: Recent and the collections on the left, the chosen list on the right, in the
// Library window (LibraryDialog); StartLibrary shows the same lists on the start page, without
// the tools that change collections. The web version shows only the Examples collection and
// cannot change it. Dragging uses pointer events: the desktop window's native file drop turns off
// the webview's own drag and drop.

const dragThreshold = 5;
// Files the start page lists before "Show all".
const startListLength = 5;

function defaultSection(recentFiles, library) {
  if (recentFiles.length) return "recent";
  return library.collections[0]?.id || "recent";
}

// The list shown: "recent" or a collection id. The library is read after the start page appears:
// until the user picks a list, the first one with files is shown. A deleted collection falls back
// to the same choice.
function useLibrarySection(recentFiles, library, libraryStatus) {
  const [section, setSectionState] = useState(() => defaultSection(recentFiles, library));
  const chosenRef = useRef(false);
  const collection = findCollection(library, section);
  useEffect(() => {
    if (libraryStatus === "ready" && !chosenRef.current) setSectionState(defaultSection(recentFiles, library));
    // Only when the library has been read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryStatus]);
  useEffect(() => {
    if (section !== "recent" && !collection) setSectionState(defaultSection(recentFiles, library));
  }, [collection, library, recentFiles, section]);
  function setSection(id) {
    chosenRef.current = true;
    setSectionState(id);
  }
  return { section, setSection, collection };
}

// The Library window's search: the query, and the notes of the projects, read once the user
// starts typing (and then for files added since). Files are found by name or notes.
function useLibrarySearch(recentFiles, library) {
  const { readLibraryNotes, t } = useAppContext();
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState(() => new Map());
  const [readingCount, setReadingCount] = useState(0);
  const requestedRef = useRef(new Set());
  const terms = useMemo(() => searchTerms(query), [query]);
  const searching = terms.length > 0;
  const files = useMemo(() => libraryFiles(recentFiles, library), [recentFiles, library]);

  useEffect(() => {
    if (!searching) return;
    const paths = files.map((file) => file.path).filter((path) => !requestedRef.current.has(filePathKey(path)));
    if (!paths.length) return;
    paths.forEach((path) => requestedRef.current.add(filePathKey(path)));
    setReadingCount((count) => count + 1);
    readLibraryNotes(paths)
      .then((found) => setNotes((previous) => new Map([...previous, ...found])))
      .catch(() => {})
      .finally(() => setReadingCount((count) => count - 1));
  }, [files, readLibraryNotes, searching]);

  const results = useMemo(() => searchLibrary(files, query, {
    notes,
    // An example is found by its title too.
    label: (file) => {
      const example = findExample(file.path);
      return example ? `${t(example.title)} ${example.fileName}` : file.name;
    }
  }), [files, notes, query, t]);

  return { query, setQuery, terms, searching, results, files, reading: readingCount > 0 };
}

// Text with the words that were searched for marked.
function Highlighted({ text, terms }) {
  return highlightParts(text, terms).map((part, index) => (
    part.match ? <mark key={index}>{part.text}</mark> : <Fragment key={index}>{part.text}</Fragment>
  ));
}

// Picks the collections that hold a file: a checkbox for each, and a field for a new one.
export function CollectionPicker({ file }) {
  const { addToCollection, createCollection, library, removeFromCollection, t } = useAppContext();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const buttonRef = useRef(null);
  const holding = new Set(collectionsWithFile(library, file.path));

  function addNew() {
    const id = createCollection(newName);
    if (!id) return;
    addToCollection(id, [file]);
    setNewName("");
  }

  const content = (
    <div className="library-picker">
      {library.collections.length > 0 && (
        <div className="library-picker-list">
          {library.collections.map((collection) => (
            <Checkbox
              key={collection.id}
              checked={holding.has(collection.id)}
              onChange={(event) => (event.target.checked
                ? addToCollection(collection.id, [file])
                : removeFromCollection(collection.id, file.path))}
            >
              {collection.name}
            </Checkbox>
          ))}
        </div>
      )}
      <Input
        size="small"
        value={newName}
        placeholder={t("New collection")}
        aria-label={t("New collection")}
        onChange={(event) => setNewName(event.target.value)}
        onPressEnter={addNew}
        suffix={(
          <button type="button" className="library-picker-add" aria-label={t("New collection")} title={t("New collection")} onClick={addNew}>
            <Plus size={14} />
          </button>
        )}
      />
    </div>
  );

  // React events from the popover (a portal) bubble through this span, not to the file row.
  const stop = (event) => event.stopPropagation();
  // Escape closes the picker and gives focus back to its button, so a second Escape closes the
  // Library window.
  function onKeyDown(event) {
    if (event.key === "Escape" && !open) return;
    event.stopPropagation();
    if (event.key !== "Escape") return;
    event.preventDefault();
    setOpen(false);
    buttonRef.current?.focus();
  }
  return (
    <span className="library-picker-anchor" onClick={stop} onKeyDown={onKeyDown} onPointerDown={stop} onDoubleClick={stop}>
      <Popover
        trigger="click"
        placement="bottomRight"
        open={open}
        onOpenChange={setOpen}
        title={t("Add {name} to collections", { name: file.name })}
        content={content}
        destroyOnHidden
      >
        <button ref={buttonRef} type="button" className="library-icon-button" aria-label={t("Add to collection")} title={t("Add to collection")}>
          <FolderPlus size={15} />
        </button>
      </Popover>
    </span>
  );
}

function ActionIcon({ icon: Icon, label, onClick, danger = false }) {
  return (
    <button
      type="button"
      className={`library-icon-button ${danger ? "library-icon-button--danger" : ""}`}
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
      }}
    >
      <Icon size={15} />
    </button>
  );
}

// One file of Recent or a collection. `compact` (the start page) puts the folder and the details on
// one line and leaves out the other collections.
// A folder on one line: when it is too long the middle gives way to an ellipsis, and the last
// folder stays whole. The full folder is the tooltip of the line.
export function FolderPath({ folder }) {
  const [head, tail] = splitFolderPath(folder);
  return (
    <span className="folder-path">
      {head && <span className="folder-path-head">{head}</span>}
      <span className="folder-path-tail">{tail}</span>
    </span>
  );
}

// The header of the Library window's file list: one label per column of FileRow.
function FileTableHeader({ inCollection }) {
  const { t } = useAppContext();
  return (
    <div className="library-table-head" aria-hidden="true">
      <span>{t("Name")}</span>
      <span className="library-cell-date">{t("Last opened")}</span>
      <span className="library-cell-leaves">{t("Leaves")}</span>
      <span>{t("Datasets")}</span>
      <span className="library-cell-collections">{inCollection ? t("Other collections") : t("Collections")}</span>
      <span />
    </div>
  );
}

// A file of Recent, a collection or the search results. In the Library window its facts are in
// columns (name and folder, date, leaves, dataset types, collections); on the start page
// (compact) they are one line under the name. match is { terms, snippet } in search results.
function FileRow({ file, sectionId, isOpen, isMissing, onDragStart, compact = false, match = null }) {
  const {
    canRevealFile, datasetTypes, libraryAvailable, library, locateFile, openLibraryFile, removeFromCollection,
    removeRecentFile, revealFile, t
  } = useAppContext();
  // An example (examples.js) shows its title and description instead of a folder.
  const example = findExample(file.path);
  const folder = isExamplePath(file.path) ? "" : recentFileFolderPath(file.path);
  const inRecent = sectionId === "recent";
  const name = example ? t(example.title) : file.name;
  // Examples open without a path, so the Library never records their size: examples.js gives it.
  const leafCount = Number.isFinite(file.leafCount) ? file.leafCount : example?.leafCount;
  const opened = file.openedAt ? formatRecentOpenedDate(file.openedAt) : "";
  const rowProps = {
    role: "button",
    tabIndex: 0,
    title: example ? example.fileName : file.path,
    onClick: () => openLibraryFile(file.path),
    onKeyDown: (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openLibraryFile(file.path);
    },
    onPointerDown: libraryAvailable && onDragStart ? (event) => onDragStart(event, file) : undefined
  };
  const icon = example
    ? <BookOpen className="library-file-icon" size={17} aria-hidden="true" />
    : <FileText className="library-file-icon" size={17} aria-hidden="true" />;
  const nameLine = (
    <span className="library-file-name">
      <strong>{match ? <Highlighted text={name} terms={match.terms} /> : name}</strong>
      {isOpen && <span className="library-badge">{t("Opened")}</span>}
    </span>
  );
  const actions = (
    <span className="library-file-actions">
      {isMissing && libraryAvailable && !isExamplePath(file.path) && (
        <ActionIcon icon={FileSearch} label={t("Locate file")} onClick={() => locateFile(file.path)} />
      )}
      {!isMissing && canRevealFile(file.path) && (
        <ActionIcon icon={FolderOpen} label={t("Show in folder")} onClick={() => revealFile(file.path)} />
      )}
      {libraryAvailable && !isMissing && <CollectionPicker file={file} />}
      {!match && (inRecent || libraryAvailable) && (
        <ActionIcon
          icon={X}
          label={inRecent ? t("Remove from Recent") : t("Remove from this collection")}
          onClick={() => (inRecent ? removeRecentFile(file.path) : removeFromCollection(sectionId, file.path))}
        />
      )}
    </span>
  );

  if (compact) {
    const details = [
      opened || t("Not opened yet"),
      Number.isFinite(leafCount) ? formatLeafCount(leafCount) : null
    ].filter(Boolean).join(" · ");
    return (
      <div {...rowProps} className={`library-file-row ${isMissing ? "is-missing" : ""}`}>
        {icon}
        <span className="library-file-copy">
          {nameLine}
          {example ? (
            <small className="library-file-description">{t(example.description)}</small>
          ) : (
            <small className={isMissing ? "library-file-missing" : undefined} title={folder}>
              {isMissing
                ? t("File not found")
                : [folder && abbreviateRecentFolderPath(file.path, 48), details].filter(Boolean).join(" · ")}
            </small>
          )}
        </span>
        {actions}
      </div>
    );
  }

  const others = collectionsWithFile(library, file.path)
    .filter((id) => id !== sectionId)
    .map((id) => findCollection(library, id));
  const types = datasetTypes.get(filePathKey(file.path))?.types;
  return (
    <div {...rowProps} className={`library-file-row library-table-row ${isMissing ? "is-missing" : ""}`}>
      <span className="library-cell-name">
        {icon}
        <span className="library-file-copy">
          {nameLine}
          {example ? (
            <small className="library-file-description">{t(example.description)}</small>
          ) : (
            <small className={`library-file-folder ${isMissing ? "library-file-missing" : ""}`} title={folder}>
              {isMissing && <span className="library-file-folder-note">{folder ? `${t("File not found")} · ` : t("File not found")}</span>}
              {folder && <FolderPath folder={folder} />}
            </small>
          )}
          {match?.snippet && (
            <small className="library-file-notes">
              <StickyNote size={12} aria-hidden="true" />
              <Highlighted text={match.snippet} terms={match.terms} />
            </small>
          )}
        </span>
      </span>
      <span className="library-cell-date" title={opened ? undefined : t("Not opened yet")}>{opened || "–"}</span>
      <span className="library-cell-leaves">{Number.isFinite(leafCount) ? leafCount.toLocaleString() : "–"}</span>
      <span className="library-cell-datasets">{types?.length ? <DatasetTypeSymbols types={types} /> : null}</span>
      <span className="library-cell-collections">
        {others.map((collection) => <span key={collection.id} className="library-chip" title={collection.name}>{collection.name}</span>)}
      </span>
      {actions}
    </div>
  );
}

// The name of a collection, changed in place.
function NameEditor({ initialName, onDone }) {
  const { t } = useAppContext();
  const [value, setValue] = useState(initialName);
  const doneRef = useRef(false);
  function finish(save) {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(save ? value : null);
  }
  return (
    <Input
      size="small"
      autoFocus
      value={value}
      placeholder={t("Collection name")}
      aria-label={t("Collection name")}
      onChange={(event) => setValue(event.target.value)}
      onPressEnter={() => finish(true)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          finish(false);
        }
      }}
      onFocus={(event) => event.target.select()}
    />
  );
}

export function LibraryView() {
  const {
    addPickedFilesToCollection, addToCollection, createCollection, deleteLibraryCollection, fileTabs, library,
    libraryAvailable, libraryPath, libraryStatus, missingPaths, moveLibraryCollection, recentFiles,
    refreshDatasetTypes, refreshMissingPaths, renameLibraryCollection, revealLibrary, t
  } = useAppContext();
  const openPaths = useMemo(() => new Set(fileTabs.flatMap((file) => file.trees)
    .map((tree) => tree.filePath)
    .filter(Boolean)
    .map(filePathKey)), [fileTabs]);
  // The files open now are listed above, under "Open now", not again in Recent; search finds them.
  const recentShown = useMemo(
    () => shownRecentFiles(recentFiles, openPaths, libraryRecentLength),
    [openPaths, recentFiles]
  );
  const { section, setSection, collection } = useLibrarySection(recentShown, library, libraryStatus);
  const search = useLibrarySearch(recentFiles, library);
  // The dataset types of the projects: when the Library is shown and when its files change.
  const libraryPathList = search.files.map((file) => file.path).join("\n");
  useEffect(() => {
    refreshDatasetTypes(libraryPathList ? libraryPathList.split("\n") : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryPathList]);
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  // Reordering a collection: { id, target: { id, position } }.
  const [reorder, setReorder] = useState(null);
  const reorderRef = useRef(null);
  // Dragging a file onto a collection: { file, x, y, targetId }.
  const [fileDrag, setFileDrag] = useState(null);
  const fileDragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const addToCollectionRef = useRef(addToCollection);
  addToCollectionRef.current = addToCollection;

  useEffect(() => {
    refreshMissingPaths();
    // Asked once each time the Library is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Picking a list ends a search.
  function showSection(id) {
    search.setQuery("");
    setSection(id);
  }

  function finishNew(name) {
    setCreating(false);
    if (name === null) return;
    const id = createCollection(name);
    if (id) showSection(id);
  }

  // Collections reorder from their grip.
  function collectionTargetAt(event, sourceId) {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-library-collection]");
    const id = row?.dataset.libraryCollection;
    if (!row || !id || id === sourceId) return null;
    const bounds = row.getBoundingClientRect();
    return { id, position: event.clientY < bounds.top + bounds.height / 2 ? "before" : "after" };
  }

  function startReorder(event, id) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    reorderRef.current = { id, target: null };
    setReorder(reorderRef.current);
  }

  function updateReorder(event) {
    const state = reorderRef.current;
    if (!state) return;
    reorderRef.current = { id: state.id, target: collectionTargetAt(event, state.id) };
    setReorder(reorderRef.current);
  }

  function endReorder(event) {
    const state = reorderRef.current;
    reorderRef.current = null;
    setReorder(null);
    if (!state) return;
    const target = collectionTargetAt(event, state.id);
    if (!target) return;
    const ids = library.collections.map((item) => item.id);
    const from = ids.indexOf(state.id);
    let to = ids.indexOf(target.id) + (target.position === "after" ? 1 : 0);
    if (from < to) to -= 1;
    moveLibraryCollection(state.id, to);
  }

  function cancelReorder() {
    reorderRef.current = null;
    setReorder(null);
  }

  // Files are dragged from their row onto a collection on the left.
  function startFileDrag(event, file) {
    if (event.button !== 0) return;
    fileDragRef.current = { file, startX: event.clientX, startY: event.clientY, active: false, pointerId: event.pointerId, element: event.currentTarget };
  }

  useEffect(() => {
    function collectionAt(event) {
      return document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-library-collection]")?.dataset.libraryCollection || null;
    }
    function onMove(event) {
      const state = fileDragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;
      if (!state.active) {
        if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < dragThreshold) return;
        state.active = true;
      }
      setFileDrag({ file: state.file, x: event.clientX, y: event.clientY, targetId: collectionAt(event) });
    }
    function onUp(event) {
      const state = fileDragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;
      fileDragRef.current = null;
      if (!state.active) return;
      // The click that follows the drop must not open the file; it comes before any timeout.
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
      setFileDrag(null);
      const targetId = collectionAt(event);
      if (targetId) addToCollectionRef.current(targetId, [state.file]);
    }
    function onCancel() {
      fileDragRef.current = null;
      setFileDrag(null);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, []);

  // A drag ends with a click on the row it started from; that click must not open the file.
  function swallowDragClick(event) {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.stopPropagation();
    event.preventDefault();
  }

  const files = section === "recent"
    ? recentShown
    : collection ? sortedCollectionFiles(collection) : [];

  function renderNavItem({ id, icon: Icon, label, count }) {
    return (
      <button
        type="button"
        className={`library-nav-item ${!search.searching && section === id ? "active" : ""}`}
        aria-current={!search.searching && section === id ? "true" : undefined}
        onClick={() => showSection(id)}
      >
        <Icon size={15} aria-hidden="true" />
        <span className="library-nav-label">{label}</span>
        {Number.isFinite(count) && <small>{count}</small>}
      </button>
    );
  }

  function renderCollectionItem(item, index) {
    const dropClass = reorder?.target?.id === item.id ? `drop-${reorder.target.position}` : "";
    const fileTarget = fileDrag?.targetId === item.id;
    if (renamingId === item.id) {
      return (
        <div key={item.id} className="library-nav-editor">
          <NameEditor
            initialName={item.name}
            onDone={(name) => {
              setRenamingId(null);
              if (name !== null) renameLibraryCollection(item.id, name);
            }}
          />
        </div>
      );
    }
    return (
      <div
        key={item.id}
        className={`library-collection-shell ${reorder?.id === item.id ? "dragging" : ""} ${dropClass} ${fileTarget ? "file-target" : ""}`}
        data-library-collection={item.id}
      >
        {libraryAvailable && <span
          className="library-drag-handle"
          role="button"
          tabIndex={0}
          title={t("Drag to reorder {name}", { name: item.name })}
          aria-label={t("Drag to reorder {name}. Use arrow keys to move it.", { name: item.name })}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            moveLibraryCollection(item.id, index + (event.key === "ArrowUp" ? -1 : 1));
          }}
          onPointerDown={(event) => startReorder(event, item.id)}
          onPointerMove={updateReorder}
          onPointerUp={endReorder}
          onPointerCancel={cancelReorder}
        >
          <GripVertical size={14} aria-hidden="true" />
        </span>}
        <button
          type="button"
          className={`library-nav-item ${!search.searching && section === item.id ? "active" : ""}`}
          aria-current={!search.searching && section === item.id ? "true" : undefined}
          onClick={() => showSection(item.id)}
          onDoubleClick={libraryAvailable ? () => setRenamingId(item.id) : undefined}
          title={item.name}
        >
          <Folder size={15} aria-hidden="true" />
          <span className="library-nav-label">{item.name}</span>
          <small>{item.files.length}</small>
        </button>
      </div>
    );
  }

  function renderHeader() {
    if (search.searching) {
      return (
        <div className="library-list-header">
          <h3>{t("Search results")}</h3>
          <small className="library-list-count" aria-live="polite">
            {search.reading ? t("Reading the notes of projects") : t("{count} found", { count: search.results.length })}
          </small>
        </div>
      );
    }
    if (section === "recent") {
      return <div className="library-list-header"><h3>{t("Recent")}</h3></div>;
    }
    if (!collection) return null;
    return (
      <div className="library-list-header">
        {renamingId === `header:${collection.id}` ? (
          <div className="library-header-editor">
            <NameEditor
              initialName={collection.name}
              onDone={(name) => {
                setRenamingId(null);
                if (name !== null) renameLibraryCollection(collection.id, name);
              }}
            />
          </div>
        ) : <h3 title={collection.name}>{collection.name}</h3>}
        {libraryAvailable && <span className="library-list-header-actions">
          <Button size="small" icon={<Plus size={14} />} onClick={() => addPickedFilesToCollection(collection.id)}>{t("Add files")}</Button>
          <ActionIcon icon={Pencil} label={t("Rename collection")} onClick={() => setRenamingId(`header:${collection.id}`)} />
          <Popconfirm
            title={t("Delete collection {name}?", { name: collection.name })}
            description={t("The files stay where they are.")}
            okText={t("Delete collection")}
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteLibraryCollection(collection.id)}
          >
            <button type="button" className="library-icon-button library-icon-button--danger" aria-label={t("Delete collection")} title={t("Delete collection")}>
              <Trash2 size={15} />
            </button>
          </Popconfirm>
        </span>}
      </div>
    );
  }

  function renderSearchResults() {
    if (!search.results.length) {
      return (
        <div className="library-empty">
          {search.reading ? <span>{t("Reading the notes of projects")}</span> : (
            <>
              <strong>{t("No files match")}</strong>
              <span>{t("File names are searched, and the notes of TOML projects.")}</span>
            </>
          )}
        </div>
      );
    }
    return (
      <div className="library-list" onClickCapture={swallowDragClick}>
        <FileTableHeader inCollection={false} />
        {search.results.map(({ file, snippet }) => (
          <FileRow
            key={file.path}
            file={file}
            sectionId="search"
            isOpen={openPaths.has(filePathKey(file.path))}
            isMissing={missingPaths.has(filePathKey(file.path))}
            onDragStart={startFileDrag}
            match={{ terms: search.terms, snippet }}
          />
        ))}
      </div>
    );
  }

  function renderList() {
    if (search.searching) return renderSearchResults();
    if (!files.length) {
      return (
        <div className="library-empty">
          {section === "recent" ? (
            <>
              <strong>{t("No recent files")}</strong>
              <span>{t("Files you open or save appear here.")}</span>
            </>
          ) : (
            <>
              <strong>{t("This collection is empty")}</strong>
              <span>{t("Add files, or drag trees here from Recent.")}</span>
            </>
          )}
        </div>
      );
    }
    return (
      <div className="library-list" onClickCapture={swallowDragClick}>
        <FileTableHeader inCollection={section !== "recent"} />
        {files.map((file) => (
          <FileRow
            key={file.path}
            file={file}
            sectionId={section}
            isOpen={openPaths.has(filePathKey(file.path))}
            isMissing={missingPaths.has(filePathKey(file.path))}
            onDragStart={startFileDrag}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={`library-view ${fileDrag ? "is-dragging-file" : ""}`}>
      <nav className="library-nav" aria-label={t("Library")}>
        <Input
          className="library-search"
          allowClear
          prefix={<Search size={14} aria-hidden="true" />}
          placeholder={t("Search names and notes")}
          aria-label={t("Search names and notes")}
          value={search.query}
          onChange={(event) => search.setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Escape clears the search first, and closes the window only when it is empty.
            if (event.key !== "Escape" || !search.query) return;
            event.stopPropagation();
            search.setQuery("");
          }}
        />
        {renderNavItem({ id: "recent", icon: Clock, label: t("Recent"), count: recentShown.length })}
        {libraryAvailable || library.collections.length ? (
          <>
            <div className="library-nav-title">
              <span>{t("Collections")}</span>
              {libraryAvailable && (
                <button type="button" aria-label={t("New collection")} title={t("New collection")} onClick={() => setCreating(true)}>
                  <Plus size={14} />
                </button>
              )}
            </div>
            <div className="library-collections">
              {library.collections.map(renderCollectionItem)}
              {creating && (
                <div className="library-nav-editor">
                  <NameEditor initialName="" onDone={finishNew} />
                </div>
              )}
              {!library.collections.length && !creating && (
                <p className="library-nav-hint">{t("Create a collection to keep trees together.")}</p>
              )}
            </div>
          </>
        ) : null}
        {libraryStatus === "error" ? (
          <p className="library-nav-hint">{t("The library could not be read, so collections are not available.")}</p>
        ) : libraryStatus === "unavailable" ? (
          <p className="library-nav-hint">{t("Make your own collections in the desktop app.")}</p>
        ) : null}
      </nav>
      <section className="library-main">
        {renderHeader()}
        {renderList()}
      </section>
      {libraryAvailable && libraryPath && (
        <footer className="library-footer">
          <button type="button" title={t("Show in folder")} onClick={revealLibrary}>
            <Folder size={13} aria-hidden="true" />
            <span>{t("Collections are saved in {path}", { path: libraryPath })}</span>
          </button>
          <LibraryArchiveButtons />
        </footer>
      )}
      {fileDrag && createPortal(
        <div className="library-drag-ghost" style={{ left: fileDrag.x + 12, top: fileDrag.y + 8 }}>
          <FileText size={14} aria-hidden="true" />
          <span>{fileDrag.file.name}</span>
        </div>,
        document.body
      )}
    </div>
  );
}

// The start page's part of the Library: a tab for Recent and for each collection, and the chosen
// list under it, in the column of the start actions. Collections are changed in the Library window.
export function StartLibrary() {
  const {
    fileTabs, library, libraryAvailable, libraryStatus, missingPaths, recentFiles, refreshMissingPaths, setLibraryOpen, t
  } = useAppContext();
  const recentShown = useMemo(() => shownRecentFiles(
    recentFiles,
    fileTabs.flatMap((file) => file.trees).map((tree) => tree.filePath).filter(Boolean),
    startRecentLength
  ), [fileTabs, recentFiles]);
  const { section, setSection, collection } = useLibrarySection(recentShown, library, libraryStatus);
  const [expanded, setExpanded] = useState(false);
  // The tabs stay on one line and scroll sideways; a faded edge shows that more tabs are there.
  const tabsRef = useRef(null);
  const [tabEdges, setTabEdges] = useState({ left: false, right: false });
  const tabCount = library.collections.length + 1;

  useEffect(() => {
    refreshMissingPaths();
    // Asked once each time the start page is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const element = tabsRef.current;
    if (!element) return undefined;
    function updateEdges() {
      const left = element.scrollLeft > 1;
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setTabEdges((edges) => (edges.left === left && edges.right === right ? edges : { left, right }));
    }
    // The mouse wheel scrolls the tabs sideways while they overflow.
    function onWheel(event) {
      if (element.scrollWidth <= element.clientWidth || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    }
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(element);
    element.addEventListener("scroll", updateEdges, { passive: true });
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", updateEdges);
      element.removeEventListener("wheel", onWheel);
    };
  }, [tabCount]);

  useEffect(() => {
    tabsRef.current?.querySelector(".start-library-tab.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [section]);

  if (!recentShown.length && !library.collections.length) return null;

  const files = section === "recent"
    ? recentShown
    : collection ? sortedCollectionFiles(collection) : [];
  const shown = expanded ? files : files.slice(0, startListLength);
  const tabs = [
    { id: "recent", label: t("Recent"), count: recentShown.length },
    ...library.collections.map((item) => ({ id: item.id, label: item.name, count: item.files.length }))
  ];
  // The list keeps the height of the longest one, so the centered start page does not move when
  // another tab is chosen.
  const longest = tabs.reduce((most, tab) => Math.max(most, tab.count), 1);
  const listStyle = {
    "--start-rows": Math.min(startListLength, longest),
    "--start-more": longest > startListLength ? 1 : 0
  };

  return (
    <section className="start-library" aria-label={t("Library")}>
      <div className="start-library-head">
        <div
          ref={tabsRef}
          className={`start-library-tabs ${tabEdges.left ? "fade-left" : ""} ${tabEdges.right ? "fade-right" : ""}`}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`start-library-tab ${section === tab.id ? "active" : ""}`}
              aria-pressed={section === tab.id}
              title={tab.label}
              onClick={() => {
                setSection(tab.id);
                setExpanded(false);
              }}
            >
              <span>{tab.label}</span>
              <small>{tab.count}</small>
            </button>
          ))}
        </div>
        {libraryAvailable && (
          <button type="button" className="start-library-manage" onClick={() => setLibraryOpen(true)}>
            <FolderCog size={14} aria-hidden="true" />
            <span>{t("Manage collections")}</span>
          </button>
        )}
      </div>
      <div className="start-library-list" style={listStyle}>
        {shown.length ? shown.map((file) => (
          <FileRow
            key={file.path}
            compact
            file={file}
            sectionId={section}
            isOpen={false}
            isMissing={missingPaths.has(filePathKey(file.path))}
          />
        )) : (
          <p className="start-library-empty">
            {section === "recent" ? t("Files you open or save appear here.") : t("This collection is empty")}
          </p>
        )}
        {files.length > shown.length && (
          <button type="button" className="start-library-more" onClick={() => setExpanded(true)}>
            {t("Show all {count}", { count: files.length })}
          </button>
        )}
      </div>
    </section>
  );
}
