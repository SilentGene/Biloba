import { Modal, Progress } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Progress of a slow reroot or reduce running in the background, with a way to stop it.
export function TreeTaskDialog() {
  const { t } = useLanguage();
  const { cancelTreeTask, treeTask } = useAppContext();
  return (
    <Modal
      title={treeTask?.label || t("Working")}
      open={Boolean(treeTask?.shown)}
      closable={false}
      maskClosable={false}
      keyboard={false}
      okButtonProps={{ style: { display: "none" } }}
      cancelText={t("Cancel")}
      onCancel={cancelTreeTask}
      destroyOnHidden
    >
      <Progress percent={Math.floor((treeTask?.progress || 0) * 100)} status="active" />
    </Modal>
  );
}
