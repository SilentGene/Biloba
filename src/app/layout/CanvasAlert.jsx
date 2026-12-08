import { Alert } from "antd";
import { useAppContext } from "../AppContext.js";
import { rich, useLanguage } from "../../i18n.jsx";

// Messages shown over the canvas (errors, warnings, dataset import results).
export function CanvasAlert() {
  const { t } = useLanguage();
  const { canvasAlert, clearCanvasAlertTimer, dismissCanvasAlert, scheduleCanvasAlertDismiss, setUnmatchedRowsDialog } = useAppContext();
  return (
    <Alert
      key={canvasAlert.id}
      className="canvas-alert"
      type={canvasAlert.type}
      showIcon
      closable
      title={canvasAlert.type === "success"
        ? t("Successfully loaded “{name}” {type} dataset", { name: canvasAlert.datasetName, type: canvasAlert.datasetType })
        : canvasAlert.message}
      description={canvasAlert.type === "success" ? (
        <span className="dataset-import-summary">
          {rich(t("Specified {total} rows: {matched} matched and {unmatched} unmatched."), {
            total: <strong>{canvasAlert.total}</strong>,
            matched: <strong>{canvasAlert.matched}</strong>,
            unmatched: canvasAlert.unmatched > 0 ? (
              <button
                type="button"
                className="dataset-unmatched-link"
                onClick={() => setUnmatchedRowsDialog(canvasAlert)}
              >
                {canvasAlert.unmatched}
              </button>
            ) : <strong>0</strong>
          })}
        </span>
      ) : canvasAlert.detail || null}
      onClose={dismissCanvasAlert}
      onMouseEnter={clearCanvasAlertTimer}
      onMouseLeave={scheduleCanvasAlertDismiss}
    />
  );
}
