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
