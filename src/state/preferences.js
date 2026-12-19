export const datasetElementWarningStorageKey = "biloba.skipDatasetElementWarning";

export function readSkipDatasetElementWarning() {
  try {
    return window.localStorage?.getItem(datasetElementWarningStorageKey) === "true";
  } catch {
    return false;
  }
}

export function writeSkipDatasetElementWarning(value) {
  try {
    window.localStorage?.setItem(datasetElementWarningStorageKey, String(value));
  } catch {
    // The preference still applies for the current session when storage is unavailable.
  }
}

// The width a side panel was dragged to (`usePanelResize`), in pixels, or null for the default.
export function readPanelWidth(storageKey) {
  try {
    const value = Number(window.localStorage?.getItem(storageKey));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writePanelWidth(storageKey, value) {
  try {
    if (value === null) window.localStorage?.removeItem(storageKey);
    else window.localStorage?.setItem(storageKey, String(Math.round(value)));
  } catch {
    // The width still applies for the current session when storage is unavailable.
  }
}

export const inspectorCollapsedStorageKey = "biloba.inspectorCollapsed";

// Whether the right-hand panel shows only its rail of section names.
export function readInspectorCollapsed() {
  try {
    return window.localStorage?.getItem(inspectorCollapsedStorageKey) === "true";
  } catch {
    return false;
  }
}

export function writeInspectorCollapsed(value) {
  try {
    window.localStorage?.setItem(inspectorCollapsedStorageKey, String(value));
  } catch {
    // The panel still stays as it is for the current session when storage is unavailable.
  }
}

export const sidebarCollapsedStorageKey = "biloba.sidebarCollapsed";

// Whether the left sidebar is folded to a thin strip with only its expand button.
export function readSidebarCollapsed() {
  try {
    return window.localStorage?.getItem(sidebarCollapsedStorageKey) === "true";
  } catch {
    return false;
  }
}

export function writeSidebarCollapsed(value) {
  try {
    window.localStorage?.setItem(sidebarCollapsedStorageKey, String(value));
  } catch {
    // The sidebar still stays as it is for the current session when storage is unavailable.
  }
}

export const updateNoticeStorageKey = "biloba.skipUpdateCheckOnStart";

// Whether the desktop app should skip its quiet update check (and notice) on start.
export function readSkipUpdateCheckOnStart() {
  try {
    return window.localStorage?.getItem(updateNoticeStorageKey) === "true";
  } catch {
    return false;
  }
}

export function writeSkipUpdateCheckOnStart(value) {
  try {
    window.localStorage?.setItem(updateNoticeStorageKey, String(value));
  } catch {
    // The preference still applies for the current session when storage is unavailable.
  }
}
