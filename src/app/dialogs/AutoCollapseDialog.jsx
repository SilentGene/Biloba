import { InputNumber, Modal } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Collapse clades by evolutionary distance or down to a number of shown tips (useAutoCollapse).
export function AutoCollapseDialog() {
  const {
    applyAutoCollapse, collapseDialog, collapseDraft, collapsePreview, collapseTips, collapseTopological,
    setCollapseDialog, setCollapseDraft
  } = useAppContext();
  // The modal renders outside #root, so its text is translated here.
  const { t } = useLanguage();
  const byDistance = collapseDialog === "distance";
  return (
    <Modal
      title={byDistance ? t("Collapse by evolutionary distance") : t("Collapse to a leaf count")}
      open={Boolean(collapseDialog)}
      okText={t("Collapse")}
      cancelText={t("Cancel")}
      onOk={applyAutoCollapse}
      onCancel={() => setCollapseDialog(null)}
      okButtonProps={{ disabled: !collapsePreview }}
      destroyOnHidden
    >
      <div className="prune-dialog">
        <p>{t("Current tree: {count} leaves. The clades collapsed now are replaced.", { count: collapseTips.toLocaleString() })}</p>
        {byDistance ? (
          <label>
            <span>{t("Largest clade depth")}</span>
            <InputNumber
              value={collapseDraft.distance}
              min={0}
              step={0.01}
              onChange={(distance) => setCollapseDraft((value) => ({ ...value, distance }))}
            />
          </label>
        ) : (
          <label>
            <span>{t("Leaves and clades to show")}</span>
            <InputNumber
              value={collapseDraft.count}
              min={1}
              max={Math.max(1, collapseTips)}
              precision={0}
              onChange={(count) => setCollapseDraft((value) => ({ ...value, count }))}
            />
          </label>
        )}
        <p>
          {byDistance
            ? t("Collapses the largest clades whose depth (the longest path from the clade's node to one of its leaves) is at most this distance.")
            : t("Collapses the clades of smallest depth until no more than this number of leaves and collapsed clades is shown.")}
          {collapseTopological ? ` ${t("This tree has no branch lengths, so every branch counts as 1.")}` : ""}
        </p>
        {collapsePreview && (
          <p>
            <strong>
              {t("Collapses {count} clades; {shown} leaves and clades are shown.", {
                count: collapsePreview.nodeIds.size.toLocaleString(),
                shown: collapsePreview.shown.toLocaleString()
              })}
            </strong>
          </p>
        )}
      </div>
    </Modal>
  );
}
