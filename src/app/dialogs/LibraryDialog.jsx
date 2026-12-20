import { Button, Modal } from "antd";
import { FileText, Library } from "lucide-react";
import { useLanguage } from "../../i18n.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";
import { CollectionPicker, FolderPath, LibraryView } from "../layout/LibraryView.jsx";
import { recentFileFolderPath } from "../../io/recentFiles.js";
import { totalTreeTabLeaves, totalTreeTabNodes } from "../../io/newick.js";

// The files open now, above the Library: each can be shown, and one that has a path can be put
// in collections.
function OpenFiles() {
  const { activeFile, fileTabs, libraryAvailable, showOpenFile, t } = useAppContext();
  if (!fileTabs.length) return null;
  return (
    <div className="library-open-files">
      <span className="library-open-files-title">{t("Open now")}</span>
      {fileTabs.map((file) => {
        const first = file.trees[0];
        const name = first.fileName || first.name;
        const path = first.filePath || "";
        const folder = recentFileFolderPath(path);
        const info = path ? {
          path,
          name,
          type: first.fileFormat,
          nodeCount: totalTreeTabNodes(file.trees),
          leafCount: totalTreeTabLeaves(file.trees)
        } : null;
        return (
          <div key={file.id} className={`library-open-file ${file.id === activeFile?.id ? "active" : ""}`}>
            <button type="button" className="library-open-file-name" title={path || name} onClick={() => showOpenFile(file.id)}>
              <FileText size={14} aria-hidden="true" />
              <strong>{name}</strong>
              {folder && <small><FolderPath folder={folder} /></small>}
            </button>
            {libraryAvailable && (info
              ? <CollectionPicker file={info} />
              : <small className="library-open-file-hint">{t("Not saved yet")}</small>)}
          </div>
        );
      })}
    </div>
  );
}

// The Library window (toolbar → Library): the files open now, Recent, Examples and collections.
export function LibraryDialog() {
  const { t } = useLanguage();
  const { libraryOpen, setLibraryOpen } = useAppContext();
  const close = () => setLibraryOpen(false);
  return (
    <Modal
      className="dataset-editor-modal library-modal"
      title={(
        <span className="library-modal-title">
          <Library size={16} aria-hidden="true" />
          <strong>{t("Library")}</strong>
        </span>
      )}
      open={libraryOpen}
      onCancel={close}
      footer={<Button type="primary" onClick={close}>{t("Close")}</Button>}
      modalRender={(modal) => (
        <DraggableModalFrame width={1280} height={720} minWidth={640} minHeight={420}>
          {modal}
        </DraggableModalFrame>
      )}
      destroyOnHidden
    >
      <div className="library-modal-body">
        <OpenFiles />
        <LibraryView />
      </div>
    </Modal>
  );
}
