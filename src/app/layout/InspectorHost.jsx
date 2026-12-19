import { AppearancePanel } from "../../ui/inspector/AppearancePanel.jsx";
import { useAppContext } from "../AppContext.js";

// Connects the right-hand panel to the app's view settings.
export function InspectorHost() {
  const { importPayloads, nodeLabelRange, nodeLabelRanges, setSettings, settings, timeTree, treeStats } = useAppContext();
  return (
    <AppearancePanel
      settings={settings}
      setSettings={setSettings}
      tipCount={treeStats.leaves}
      nodeLabelRange={nodeLabelRange}
      nodeLabelRanges={nodeLabelRanges}
      timeTree={timeTree}
      onAddDatasetText={(content, name) => importPayloads([{ path: "", name, ext: "", content }])}
    />
  );
}