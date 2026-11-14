import { Alert } from "antd";
import { useAppContext } from "../AppContext.js";

// Messages shown over the canvas (errors, warnings, dataset import results).
export function CanvasAlert() {
  const { canvasAlert, clearCanvasAlertTimer, dismissCanvasAlert, scheduleCanvasAlertDismiss, setUnmatchedRowsDialog } = useAppContext();
  return (
    <Alert
      key={canvasAlert.id}
      className="canvas-alert"
      type={canvasAlert.type}
      showIcon
      closable
      title={canvasAlert.type === "success"
        ? `Successfully loaded “${canvasAlert.datasetName}” ${canvasAlert.datasetType} dataset`
        : canvasAlert.message}
      description={canvasAlert.type === "success" ? (
        <span className="dataset-import-summary">
          Specified <strong>{canvasAlert.total}</strong> rows: <strong>{canvasAlert.matched}</strong> matched and{" "}
          {canvasAlert.unmatched > 0 ? (
            <button
              type="button"
              className="dataset-unmatched-link"
              onClick={() => setUnmatchedRowsDialog(canvasAlert)}
            >
              {canvasAlert.unmatched}
            </button>
          ) : <strong>0</strong>} unmatched.
        </span>
      ) : canvasAlert.detail || null}
      onClose={dismissCanvasAlert}
      onMouseEnter={clearCanvasAlertTimer}
      onMouseLeave={scheduleCanvasAlertDismiss}
    />
  );
}
