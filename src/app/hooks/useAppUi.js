import { getCurrentWindow } from "@tauri-apps/api/window";
import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useRef, useState } from "react";
import packageMetadata from "../../../package.json";
import { createValueStore } from "../../state/valueStore.js";
import { t } from "../../i18nCore.js";
import { errorText } from "../../utils/errorText.js";

// Small pieces of shared UI state: status line, open menu, zoom, version, full screen.
export function useAppUi() {
  // The canvas zoom changes on every wheel step; only the zoom label shows it, so it lives in a
  // store the label subscribes to instead of App state (which would re-render everything).
  const [canvasScaleStore] = useState(() => createValueStore(1));
  // The canvas viewport ({ scale, x, y }), read when a project is saved; also no App state.
  const [canvasViewportStore] = useState(() => createValueStore(null));

  const [status, setStatus] = useState(() => t("Ready for Newick, Nexus, phyloXML, or Biloba project files"));

  const [openMenu, setOpenMenu] = useState(null);

  const [aboutOpen, setAboutOpen] = useState(false);

  const [datasetGuideOpen, setDatasetGuideOpen] = useState(false);

  const [appVersion, setAppVersion] = useState(packageMetadata.version);

  const toolbarRef = useRef(null);

  const svgRef = useRef(null);

  useEffect(() => {
    if (!window.__TAURI_INTERNALS__) return;
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

  async function toggleFullscreen() {
    try {
      if (window.__TAURI_INTERNALS__) {
        const appWindow = getCurrentWindow();
        await appWindow.setFullscreen(!(await appWindow.isFullscreen()));
        return;
      }
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      setStatus(t("Could not toggle full screen: {message}", { message: errorText(error) }));
    }
  }

  return {
    aboutOpen, appVersion, canvasScaleStore, canvasViewportStore, datasetGuideOpen, openMenu, setAboutOpen,
    setDatasetGuideOpen, setOpenMenu, setStatus, status, svgRef, toggleFullscreen, toolbarRef
  };
}
