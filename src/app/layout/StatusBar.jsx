import { PreferencesMenu } from "../../ui/toolbar/PreferencesMenu.jsx";
import { useAppContext } from "../AppContext.js";

// The status line and tree metrics at the bottom.
export function StatusBar() {
  const {
    branchStats,
    checkForUpdates,
    openMenu,
    setAboutOpen,
    setDatasetGuideOpen,
    setMcpDialogOpen,
    setOpenMenu,
    status,
    t,
    treeStats
  } = useAppContext();
  return (
    <footer className="statusbar">
      <div className="statusbar-left">
        <PreferencesMenu
          open={openMenu === "preferences"}
          onToggle={() => setOpenMenu((value) => (value === "preferences" ? null : "preferences"))}
          onAbout={() => {
            setOpenMenu(null);
            setAboutOpen(true);
          }}
          onAiConnection={() => {
            setOpenMenu(null);
            setMcpDialogOpen(true);
          }}
          onUpdates={() => {
            setOpenMenu(null);
            checkForUpdates();
          }}
          onDatasetGuide={() => {
            setOpenMenu(null);
            setDatasetGuideOpen(true);
          }}
        />
        <span className="status-message">{status}</span>
      </div>
      <div className="statusbar-metrics" aria-label={t("Tree information")}>
        <span>{t("Leaves: {value}", { value: treeStats.leaves.toLocaleString() })}</span>
        <span>{t("Nodes: {value}", { value: treeStats.rows.length.toLocaleString() })}</span>
        <span>{t("Max depth: {value}", { value: branchStats.maxDepth.toFixed(3) })}</span>
        <span>{t("Mean branch length: {value}", { value: branchStats.meanBranch.toFixed(4) })}</span>
      </div>
    </footer>
  );
}
