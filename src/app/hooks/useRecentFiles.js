import { useMemo, useState } from "react";
import {
  abbreviateRecentFolderPath,
  formatLeafCount,
  formatRecentOpenedDate,
  normalizeRecentFiles,
  readRecentFiles,
  recentFileFolderPath,
  writeRecentFiles
} from "../../io/recentFiles.js";

// The recent files list and its menu.
export function useRecentFiles() {
  const [recentFiles, setRecentFiles] = useState(readRecentFiles);

  const recentMenuItems = useMemo(
    () => recentFiles.map((file) => ({
      id: file.path,
      label: file.name,
      scrollLongLabel: [...file.name].length > 50,
      scrollDuration: `${Math.min(18, Math.max(5, Math.ceil([...file.name].length / 12)))}s`,
      detail: abbreviateRecentFolderPath(file.path),
      hint: `${formatRecentOpenedDate(file.openedAt)} · ${formatLeafCount(file.leafCount)}`,
      title: recentFileFolderPath(file.path)
    })),
    [recentFiles]
  );

  function rememberRecentFile(file, type, options = {}) {
    if (!file?.path) return;
    setRecentFiles((items) => {
      const next = normalizeRecentFiles([
        {
          path: file.path,
          name: file.name || file.path.split(/[\\/]/).pop() || file.path,
          type,
          nodeCount: Number.isFinite(options.nodeCount) ? options.nodeCount : null,
          leafCount: Number.isFinite(options.leafCount) ? options.leafCount : null,
          openedAt: new Date().toISOString()
        },
        ...items
      ]);
      writeRecentFiles(next);
      return next;
    });
  }

  function removeRecentFile(path) {
    setRecentFiles((items) => {
      const next = normalizeRecentFiles(items.filter((item) => item.path !== path));
      writeRecentFiles(next);
      return next;
    });
  }

  return { recentMenuItems, rememberRecentFile, removeRecentFile };
}
