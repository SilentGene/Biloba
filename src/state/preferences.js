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

export const inspectorWidthStorageKey = "biloba.inspectorWidth";

// The width the right-hand panel was dragged to, in pixels, or null for the default.
export function readInspectorWidth() {
  try {
    const value = Number(window.localStorage?.getItem(inspectorWidthStorageKey));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeInspectorWidth(value) {
  try {
    if (value === null) window.localStorage?.removeItem(inspectorWidthStorageKey);
    else window.localStorage?.setItem(inspectorWidthStorageKey, String(Math.round(value)));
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
