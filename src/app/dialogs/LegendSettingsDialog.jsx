import { Button, Modal } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { useEffect } from "react";
import { useLanguage } from "../../i18n.jsx";
import { LegendAlignPanel, LegendGroupEditor } from "../../ui/inspector/legendControls.jsx";
import { DraggableModalFrame } from "../../ui/DraggableModalFrame.jsx";
import { useAppContext } from "../AppContext.js";

// The settings of one legend group, opened from the sidebar's legend list or by clicking the legend
// on the canvas; it is also deleted here. Changes apply at once and the canvas stays usable, like
// DatasetSettingsDialog.
export function LegendSettingsDialog() {
  const { t } = useLanguage();
  const { alignLegends, deleteLegend, legends, setSettingsLegendId, settingsLegendId, updateLegend } = useAppContext();
  const legend = legends.find((item) => item.id === settingsLegendId) || null;

  // A deleted legend, or another file, closes the dialog.
  useEffect(() => {
    if (settingsLegendId && !legend) setSettingsLegendId(null);
  }, [legend, setSettingsLegendId, settingsLegendId]);

  const close = () => setSettingsLegendId(null);

  return (
    <Modal
      className="dataset-editor-modal dataset-settings-modal"
      wrapClassName="dataset-settings-modal-wrap"
      title={legend ? (
        <span className="dataset-settings-title">
          <span className="dataset-settings-title-swatch" style={{ background: legend.entries[0]?.fillColor || "var(--brand-green)" }} aria-hidden="true" />
          <strong>{legend.title}</strong>
          <small>{t("Legend")}</small>
        </span>
      ) : null}
      open={Boolean(legend)}
      mask={false}
      onCancel={close}
      footer={(
        <div className="dataset-settings-footer">
          <Button danger icon={<DeleteOutlined />} onClick={() => legend && deleteLegend(legend.id)}>{t("Delete legend")}</Button>
          <Button type="primary" onClick={close}>{t("Close")}</Button>
        </div>
      )}
      modalRender={(modal) => (
        <DraggableModalFrame resetKey={settingsLegendId} width={420} height={640} minWidth={340} minHeight={300}>
          {modal}
        </DraggableModalFrame>
      )}
      destroyOnHidden
    >
      {legend && (
        <div className="dataset-settings-body legend-settings-body">
          {legends.length > 1 && <LegendAlignPanel onAlign={alignLegends} />}
          <LegendGroupEditor legend={legend} onUpdate={updateLegend} />
        </div>
      )}
    </Modal>
  );
}
