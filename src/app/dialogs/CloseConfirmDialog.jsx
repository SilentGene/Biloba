import { Button, Modal } from "antd";
import { useAppContext } from "../AppContext.js";

// Asks before closing a file or the window with unsaved changes.
export function CloseConfirmDialog() {
  const { closeRequest, confirmCloseWithoutSaving, saveThenClose, setCloseRequest } = useAppContext();
  return (
    <Modal
      open={Boolean(closeRequest)}
      title={closeRequest?.kind === "window" ? "Quit with unsaved changes?" : "Save changes before closing?"}
      onCancel={() => { if (!closeRequest?.saving) setCloseRequest(null); }}
      maskClosable={false}
      footer={closeRequest?.kind === "window" ? [
        <Button key="cancel" onClick={() => setCloseRequest(null)}>Cancel</Button>,
        <Button key="quit" danger onClick={confirmCloseWithoutSaving}>Quit without saving</Button>
      ] : [
        <Button key="cancel" disabled={closeRequest?.saving} onClick={() => setCloseRequest(null)}>Cancel</Button>,
        <Button key="discard" danger disabled={closeRequest?.saving} onClick={confirmCloseWithoutSaving}>Don't save</Button>,
        <Button key="save" type="primary" loading={closeRequest?.saving} onClick={saveThenClose}>Save</Button>
      ]}
    >
      {closeRequest?.kind === "window" ? (
        <div>
          <p>These files have changes that are not saved:</p>
          <ul>{closeRequest.fileNames.map((name) => <li key={name}>{name}</li>)}</ul>
        </div>
      ) : closeRequest ? (
        <p>“{closeRequest.fileName}” has changes that are not saved. If you close it without saving, they are lost.</p>
      ) : null}
    </Modal>
  );
}
