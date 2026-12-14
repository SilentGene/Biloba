import { useEffect, useRef, useState } from "react";
import { t } from "../i18nCore.js";

// Subscribe before draining so a cold launch and a second Open With request
// cannot fall into a gap. Keep paths in native memory until a library exists.
export function useFinderOpen({ ready, open, onError }) {
  const api = window.biloba;
  const [request, setRequest] = useState(0);
  const done = useRef(0);
  const running = useRef(false);
  const callbacks = useRef();
  callbacks.current = { open, onError };
  useEffect(() => {
    if (!api?.onOpenFiles) return;
    let disposed = false;
    let unsubscribe;
    const notify = () => {
      if (!disposed) setRequest((n) => n + 1);
    };
    api
      .onOpenFiles(notify)
      .then((stop) => {
        if (disposed) stop();
        else {
          unsubscribe = stop;
          notify();
        }
      })
      .catch((e) => {
        if (!disposed) callbacks.current.onError(String(e));
      });
    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [api]);

  useEffect(() => {
    if (!ready || request === done.current) return;
    let timer;
    async function drain() {
      // Leave open reconciliation results and dataset drafts in place.
      if (
        running.current ||
        Array.from(
          document.querySelectorAll('dialog[open], [role="dialog"]'),
        ).some((el) => el.getClientRects().length)
      ) {
        timer = setTimeout(drain, 350);
        return;
      }
      running.current = true;
      done.current = request;
      try {
        const paths = await api.takeOpenFiles();
        const errors = [];
        for (const path of new Set(paths)) {
          try {
            await callbacks.current.open(path);
          } catch (error) {
            errors.push(
              path.split("/").pop() + " · " + String(error?.message || error),
            );
          }
        }
        if (errors.length) throw Error(errors.join("\n"));
      } catch (error) {
        callbacks.current.onError(
          t("Could not import file: {message}", {
            message: error.message || String(error),
          }),
        );
      } finally {
        running.current = false;
      }
    }
    void drain();
    return () => clearTimeout(timer);
  }, [api, ready, request]);
}
