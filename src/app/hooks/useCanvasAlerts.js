import { useEffect, useRef, useState } from "react";

// Messages shown over the canvas, which dismiss themselves after a while.
export function useCanvasAlerts() {
  const [canvasAlert, setCanvasAlert] = useState(null);

  const canvasAlertTimerRef = useRef(null);

  function clearCanvasAlertTimer() {
    if (canvasAlertTimerRef.current) window.clearTimeout(canvasAlertTimerRef.current);
    canvasAlertTimerRef.current = null;
  }

  function scheduleCanvasAlertDismiss() {
    clearCanvasAlertTimer();
    canvasAlertTimerRef.current = window.setTimeout(() => {
      setCanvasAlert(null);
      canvasAlertTimerRef.current = null;
    }, 8000);
  }

  function showCanvasError(message) {
    setCanvasAlert({ id: crypto.randomUUID(), type: "error", message });
    scheduleCanvasAlertDismiss();
  }

  function showCanvasWarning(message, detail) {
    setCanvasAlert({ id: crypto.randomUUID(), type: "warning", message, detail });
    scheduleCanvasAlertDismiss();
  }

  function showDatasetSuccess(dataset, summary) {
    setCanvasAlert({
      id: crypto.randomUUID(),
      type: "success",
      datasetName: dataset.name,
      datasetType: dataset.type,
      ...summary
    });
    scheduleCanvasAlertDismiss();
  }

  function dismissCanvasAlert() {
    clearCanvasAlertTimer();
    setCanvasAlert(null);
  }

  useEffect(() => () => {
    clearCanvasAlertTimer();
  }, []);

  return {
    canvasAlert, clearCanvasAlertTimer, dismissCanvasAlert, scheduleCanvasAlertDismiss,
    setCanvasAlert, showCanvasError, showCanvasWarning, showDatasetSuccess
  };
}
