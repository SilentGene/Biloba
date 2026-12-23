import { useEffect, useRef } from "react";

const waitInterval = 300;

// Whether a dialog that blocks the window is shown. Opening a file behind one could apply its
// answer to the wrong file. The Library does not count: opening a file closes it. Windows
// without a mask (settings, style rules) let the user switch files anyway.
function blockingDialogShown() {
  return [...document.querySelectorAll(".ant-modal-mask")].some((mask) => (
    mask.getClientRects().length > 0 && !mask.parentElement?.querySelector(".library-modal")
  ));
}

const pause = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

// Opens the files the system passes to the desktop app (double-click, "Open with", command line),
// at launch and while it runs. They wait in the desktop side until no dialog or tree task is in
// the way.
export function useSystemOpenFiles({ busy, openFilePath }) {
  // Always the functions and state of the last render, for the listener set up once.
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { busy, openFilePath };
  });

  useEffect(() => {
    const api = window.biloba;
    if (!api?.onOpenFiles) return undefined;
    let stopped = false;
    let running = false;
    let again = false;
    let unlisten = null;

    async function openWaitingFiles() {
      again = true;
      if (running) return;
      running = true;
      try {
        while (again && !stopped) {
          again = false;
          while (!stopped && (latest.current.busy || blockingDialogShown())) await pause(waitInterval);
          if (stopped) return;
          for (const path of await api.takeOpenFiles()) {
            await latest.current.openFilePath(path);
            // Let the opened file render, so that the next one sees it among the open files.
            await pause(0);
          }
        }
      } catch (error) {
        console.error("Could not take the files to open", error);
      } finally {
        running = false;
      }
    }

    // Listen first, then look: a file that arrives in between is not missed.
    api.onOpenFiles(openWaitingFiles)
      .then((stop) => {
        if (stopped) stop();
        else unlisten = stop;
      })
      .catch((error) => console.error("Could not listen for files to open", error))
      .then(() => { if (!stopped) openWaitingFiles(); });
    return () => {
      stopped = true;
      unlisten?.();
    };
  }, []);
}
