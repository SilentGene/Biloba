import { notification } from "antd";
import { useEffect, useRef, useState } from "react";
import { readSkipUpdateCheckOnStart, writeSkipUpdateCheckOnStart } from "../../state/preferences.js";

// How long after start the desktop app looks for a newer version on its own.
const STARTUP_CHECK_DELAY_MS = 5000;

// In-app updates. The desktop app checks quietly a few seconds after start and shows a small
// notice only when a newer version exists; "Check for Updates" (Preferences menu, About dialog)
// opens the update dialog and checks again; the dialog can turn the check on start off.
// The web version has nothing to update.
//
// update.phase: "idle" | "checking" | "latest" | "available" | "downloading" | "error" | "web"
export function useAppUpdates({ t }) {
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [update, setUpdate] = useState({ phase: "idle" });
  const [checkOnStart, setCheckOnStartState] = useState(() => !readSkipUpdateCheckOnStart());
  const [notice, noticeHolder] = notification.useNotification();
  const busy = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const updater = typeof window === "undefined" ? null : window.biloba?.updates;

  async function runCheck() {
    if (!updater) return { phase: "web" };
    try {
      const found = await updater.check();
      return found ? { phase: "available", ...found } : { phase: "latest" };
    } catch (error) {
      return { phase: "error", error: error?.message || String(error) };
    }
  }

  async function checkForUpdates() {
    setUpdateDialogOpen(true);
    if (busy.current) return;
    busy.current = true;
    setUpdate({ phase: "checking" });
    setUpdate(await runCheck());
    busy.current = false;
  }

  function setCheckOnStart(value) {
    setCheckOnStartState(value);
    writeSkipUpdateCheckOnStart(!value);
    if (!value) notice.destroy("biloba-update");
  }

  async function installUpdate() {
    if (!updater || busy.current) return;
    busy.current = true;
    setUpdate((current) => ({ ...current, phase: "downloading", downloaded: 0, total: 0 }));
    try {
      // On success the app restarts (on Windows the installer closes it), so nothing follows.
      await updater.install((downloaded, total) => {
        setUpdate((current) => ({ ...current, downloaded, total }));
      });
    } catch (error) {
      setUpdate((current) => ({ ...current, phase: "error", error: error?.message || String(error) }));
    }
    busy.current = false;
  }

  useEffect(() => {
    if (!updater || readSkipUpdateCheckOnStart()) return undefined;
    const timer = setTimeout(async () => {
      if (busy.current) return;
      busy.current = true;
      const result = await runCheck();
      busy.current = false;
      // Kept for the dialog, in case it was opened while this check ran.
      setUpdate(result);
      // Quiet: no notice when up to date, offline or the check failed.
      if (result.phase !== "available") return;
      const translate = tRef.current;
      notice.info({
        key: "biloba-update",
        message: translate("Biloba {version} is available", { version: result.version }),
        description: translate("Click here, or open Preferences → Check for Updates, to install it."),
        placement: "bottomLeft",
        duration: 12,
        onClick: () => {
          notice.destroy("biloba-update");
          setUpdateDialogOpen(true);
        }
      });
    }, STARTUP_CHECK_DELAY_MS);
    return () => clearTimeout(timer);
    // Runs once on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    checkForUpdates, checkOnStart, installUpdate, noticeHolder, setCheckOnStart, setUpdateDialogOpen, update, updateDialogOpen
  };
}
