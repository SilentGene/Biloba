import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { useLanguage } from "../../i18n.jsx";

// The desktop app draws its own title bar: the toolbar is the drag region
// (data-tauri-drag-region) and these buttons replace the native ones.
// On macOS the native traffic lights stay (tauri.macos.conf.json, "Overlay").

export const windowChrome = (() => {
  if (typeof window === "undefined" || !window.__TAURI_INTERNALS__) return "browser";
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac/i.test(platform) ? "mac" : "custom";
})();

export function WindowControls() {
  const { t } = useLanguage();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (windowChrome !== "custom") return undefined;
    const appWindow = getCurrentWindow();
    let unlisten = null;
    let disposed = false;
    const update = () => appWindow.isMaximized().then((value) => { if (!disposed) setMaximized(value); }).catch(() => {});
    update();
    appWindow.onResized(update).then((fn) => { if (disposed) fn(); else unlisten = fn; }).catch(() => {});
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  if (windowChrome !== "custom") return null;
  const appWindow = getCurrentWindow();
  const maximizeLabel = maximized ? t("Restore") : t("Maximize");
  return (
    <div className="window-controls">
      <button className="window-control" aria-label={t("Minimize")} title={t("Minimize")} onClick={() => void appWindow.minimize()}>
        <Minus size={13} strokeWidth={1.5} />
      </button>
      <button className="window-control" aria-label={maximizeLabel} title={maximizeLabel} onClick={() => void appWindow.toggleMaximize()}>
        {maximized ? <Copy size={10} strokeWidth={1.5} style={{ transform: "scaleX(-1)" }} /> : <Square size={10} strokeWidth={1.5} />}
      </button>
      <button className="window-control close" aria-label={t("Close")} title={t("Close")} onClick={() => void appWindow.close()}>
        <X size={14} strokeWidth={1.5} />
      </button>
    </div>
  );
}
