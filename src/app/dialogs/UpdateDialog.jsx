import { Button, Checkbox, Modal, Progress, Spin } from "antd";
import { useAppContext } from "../AppContext.js";

// The in-app update dialog (Preferences → Check for Updates, or the About dialog). Ant Design
// renders it outside #root, so all its text goes through t().
export function UpdateDialog() {
  const {
    appVersion, checkOnStart, dirtyFileNames, installUpdate, noticeHolder, setCheckOnStart, setUpdateDialogOpen, t, update, updateDialogOpen
  } = useAppContext();
  const { phase } = update;
  const downloading = phase === "downloading";
  const close = () => {
    if (!downloading) setUpdateDialogOpen(false);
  };
  const percent = update.total ? Math.min(100, Math.round((update.downloaded / update.total) * 100)) : 0;

  let body;
  if (phase === "idle" || phase === "checking") {
    body = <p className="update-dialog-status"><Spin size="small" /> {t("Checking for updates…")}</p>;
  } else if (phase === "latest") {
    body = <p>{t("Biloba {version} is the newest version.", { version: appVersion })}</p>;
  } else if (phase === "web") {
    body = <p>{t("The web version is always up to date: reload the page to get the newest version.")}</p>;
  } else if (phase === "error") {
    body = <p>{t("Could not update: {message}", { message: update.error })}</p>;
  } else {
    body = (
      <>
        <p>{t("Biloba {version} is available. You have {current}.", { version: update.version, current: appVersion })}</p>
        {update.notes && <div className="update-dialog-notes">{update.notes}</div>}
        {!downloading && dirtyFileNames.length > 0 && (
          <div>
            <p>{t("These files have changes that are not saved:")}</p>
            <ul>{dirtyFileNames.map((name, index) => <li key={index}>{name}</li>)}</ul>
            <p>{t("Save or close them first: installing the update closes Biloba.")}</p>
          </div>
        )}
        {downloading && (
          <div className="update-dialog-progress">
            <Progress percent={percent} size="small" status="active" />
            <span>{t("Downloading the update… Biloba restarts when it is installed.")}</span>
          </div>
        )}
      </>
    );
  }

  const footer = phase === "available" || downloading
    ? [
      <Button key="later" onClick={close} disabled={downloading}>{t("Later")}</Button>,
      <Button key="install" type="primary" onClick={installUpdate} disabled={!downloading && dirtyFileNames.length > 0} loading={downloading}>{t("Install and restart")}</Button>
    ]
    : [<Button key="close" onClick={close}>{t("Close")}</Button>];

  return (
    <>
      {noticeHolder}
      <Modal
        className="update-dialog"
        open={updateDialogOpen}
        title={t("Software update")}
        footer={footer}
        width={440}
        centered
        closable={!downloading}
        maskClosable={!downloading}
        onCancel={close}
      >
        {body}
        {phase !== "web" && (
          <Checkbox
            className="update-dialog-auto"
            checked={!checkOnStart}
            onChange={(event) => setCheckOnStart(!event.target.checked)}
          >
            {t("Don't check for updates automatically")}
          </Checkbox>
        )}
      </Modal>
    </>
  );
}
