import { Button, Modal } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Asks before saving to a tree file that cannot hold everything done to the tree.
export function LossySaveDialog() {
  const { t } = useLanguage();
  const { answerLossySave, lossySave } = useAppContext();
  return (
    <Modal
      open={Boolean(lossySave)}
      title={t("Save only the tree?")}
      onCancel={() => answerLossySave(null)}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={() => answerLossySave(null)}>{t("Cancel")}</Button>,
        <Button key="tree" danger onClick={() => answerLossySave("tree")}>{t("Save as {format} anyway", { format: lossySave?.format })}</Button>,
        <Button key="project" type="primary" onClick={() => answerLossySave("project")}>{t("Save as .toml project")}</Button>
      ]}
    >
      {lossySave && (
        <>
          <p>{t("A {format} file can only hold the tree. If you save “{name}” in this format, these are lost:", { format: lossySave.format, name: lossySave.fileName })}</p>
          <ul>{lossySave.lost.map((part) => <li key={part}>{t(part)}</li>)}</ul>
          <p>{t("A Biloba project (.toml) keeps all your edits and leaves this file as it is.")}</p>
        </>
      )}
    </Modal>
  );
}
