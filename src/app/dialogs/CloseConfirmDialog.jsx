import { Button, Modal } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Asks before closing a file or the window with unsaved changes.
export function CloseConfirmDialog() {
  const { t } = useLanguage();
  const { closeRequest, confirmCloseWithoutSaving, lossySave, saveThenClose, setCloseRequest } = useAppContext();
  return (
    <Modal
      // LossySaveDialog's question may come up while saving, and would open below this dialog.
      open={Boolean(closeRequest) && !lossySave}
      title={closeRequest?.kind === "window" ? t("Quit with unsaved changes?") : t("Save changes before closing?")}
      onCancel={() => { if (!closeRequest?.saving) setCloseRequest(null); }}
      maskClosable={false}
      footer={closeRequest?.kind === "window" ? [
        <Button key="cancel" onClick={() => setCloseRequest(null)}>{t("Cancel")}</Button>,
        <Button key="quit" danger onClick={confirmCloseWithoutSaving}>{t("Quit without saving")}</Button>
      ] : [
        <Button key="cancel" disabled={closeRequest?.saving} onClick={() => setCloseRequest(null)}>{t("Cancel")}</Button>,
        <Button key="discard" danger disabled={closeRequest?.saving} onClick={confirmCloseWithoutSaving}>{t("Don't save")}</Button>,
        <Button key="save" type="primary" loading={closeRequest?.saving} onClick={saveThenClose}>{t("Save")}</Button>
      ]}
    >
      {closeRequest?.kind === "window" ? (
        <div>
          <p>{t("These files have changes that are not saved:")}</p>
          <ul>{closeRequest.fileNames.map((name) => <li key={name}>{name}</li>)}</ul>
        </div>
      ) : closeRequest ? (
        <p>{t("“{name}” has changes that are not saved. If you close it without saving, they are lost.", { name: closeRequest.fileName })}</p>
      ) : null}
    </Modal>
  );
}
