import { InputNumber, Modal } from "antd";
import { useAppContext } from "../AppContext.js";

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
  return (
    <Modal
      title="Reduce"
      open={Boolean(pruneDialog)}
      okText="Reduce"
      onOk={pruneActiveTree}
      onCancel={() => setPruneDialog(null)}
      okButtonProps={{ disabled: !hasActiveTree || treeStats.leaves <= 3 }}
      destroyOnHidden
    >
      <div className="prune-dialog">
        <p>Current tree: {treeStats.leaves.toLocaleString()} tips. At least 3 tips will be retained.</p>
        {pruneDialog === "percent" ? (
          <label>
            <span>Tree length to retain (%)</span>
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
            <span>Keep tips</span>
            <InputNumber
              value={pruneDraft.tips}
              min={3}
              max={Math.max(3, treeStats.leaves - 1)}
              precision={0}
              onChange={(tips) => setPruneDraft((value) => ({ ...value, tips }))}
            />
          </label>
        )}
      </div>
    </Modal>
  );
}
