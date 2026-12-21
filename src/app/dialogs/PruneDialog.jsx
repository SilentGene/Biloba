import { InputNumber, Modal } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Treemmer pruning options.
export function PruneDialog() {
  const {
    hasActiveTree,
    pruneActiveTree,
    pruneDialog,
    pruneDraft,
    setPruneDialog,
    setPruneDraft,
    treeStats
  } = useAppContext();
  // The modal renders outside #root, so its text is translated here.
  const { t } = useLanguage();
  return (
    <Modal
      title={t("Reduce")}
      open={Boolean(pruneDialog)}
      okText={t("Reduce")}
      cancelText={t("Cancel")}
      onOk={pruneActiveTree}
      onCancel={() => setPruneDialog(null)}
      okButtonProps={{ disabled: !hasActiveTree || treeStats.leaves <= 3 }}
      destroyOnHidden
    >
      <div className="prune-dialog">
        <p>{t("Current tree: {count} leaves. At least 3 leaves will be retained.", { count: treeStats.leaves.toLocaleString() })}</p>
        {pruneDialog === "percent" ? (
          <label>
            <span>{t("Tree length to retain (%)")}</span>
            <InputNumber
              value={pruneDraft.percent}
              min={1}
              max={99}
              precision={1}
              addonAfter="%"
              onChange={(percent) => setPruneDraft((value) => ({ ...value, percent }))}
            />
          </label>
        ) : (
          <label>
            <span>{t("Keep leaves")}</span>
            <InputNumber
              value={pruneDraft.tips}
              min={3}
              max={Math.max(3, treeStats.leaves - 1)}
              precision={0}
              onChange={(tips) => setPruneDraft((value) => ({ ...value, tips }))}
            />
          </label>
        )}
        <label>
          <span>{t("Random seed (optional)")}</span>
          <InputNumber
            value={pruneDraft.seed}
            min={0}
            max={4294967295}
            precision={0}
            placeholder={t("Different each time")}
            onChange={(seed) => setPruneDraft((value) => ({ ...value, seed }))}
          />
        </label>
        <p>{t("Treemmer drops one leaf of each closest pair at random. Enter a seed to get the same result every time.")}</p>
      </div>
    </Modal>
  );
}
