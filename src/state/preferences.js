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
