import { msg } from "../i18nCore.js";

// Automatic backups of the library (Library window → Backup library → Back up automatically).
// Off until the user switches them on and picks a folder. Kept in localStorage, like Recent:
//   { enabled, interval, folder, keep, lastBackup, excluded }
// interval is a key of backupIntervals; keep is how many automatic backups stay in the folder
// (0: all), so a backup is deleted after that many cycles; lastBackup the ISO time of the last
// automatic backup (picking another folder starts the count again); excluded the ids of the
// collections unticked in the Backup dialog, which automatic backups leave out (new ones are in).
// Automatic backups are named Biloba_library_backup_<date>.zip, so that pruning old ones never
// touches a zip the user saved by hand (Biloba_library_<date>.zip).

export const libraryBackupStorageKey = "biloba.libraryBackup";

const day = 24 * 60 * 60 * 1000;

export const backupIntervals = [
  { value: "1d", label: msg("Every day"), days: 1 },
  { value: "3d", label: msg("Every 3 days"), days: 3 },
  { value: "1w", label: msg("Every week"), days: 7 },
  { value: "1m", label: msg("Every month"), days: 30 }
];

// After how many backup cycles an automatic backup is deleted: the newest `keep` stay (one is
// made per cycle). Counting backups rather than days means a long pause (Biloba not run) never
// deletes every old backup at once.
export const backupKeepOptions = [
  { value: 3, label: msg("After 3 cycles") },
  { value: 5, label: msg("After 5 cycles") },
  { value: 10, label: msg("After 10 cycles") },
  { value: 30, label: msg("After 30 cycles") },
  { value: 0, label: msg("Never") }
];

/** @returns {{ enabled: boolean, interval: string, folder: string, keep: number, lastBackup: string | null, excluded: string[] }} */
export function defaultBackupSettings() {
  return { enabled: false, interval: "1w", folder: "", keep: 10, lastBackup: null, excluded: [] };
}

export function normalizeBackupSettings(value) {
  const defaults = defaultBackupSettings();
  if (!value || typeof value !== "object") return defaults;
  const folder = typeof value.folder === "string" ? value.folder.trim() : "";
  const lastBackup = typeof value.lastBackup === "string" && Number.isFinite(Date.parse(value.lastBackup)) ? value.lastBackup : null;
  return {
    // Never on without a folder: switching on asks for one.
    enabled: Boolean(value.enabled) && Boolean(folder),
    interval: backupIntervals.some((item) => item.value === value.interval) ? value.interval : defaults.interval,
    folder,
    keep: backupKeepOptions.some((item) => item.value === value.keep) ? value.keep : defaults.keep,
    lastBackup,
    excluded: Array.isArray(value.excluded) ? [...new Set(value.excluded.filter((id) => typeof id === "string" && id))] : []
  };
}

export function readBackupSettings(storage = globalThis.localStorage) {
  try {
    return normalizeBackupSettings(JSON.parse(storage?.getItem(libraryBackupStorageKey) || "null"));
  } catch {
    return defaultBackupSettings();
  }
}

export function writeBackupSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(libraryBackupStorageKey, JSON.stringify(normalizeBackupSettings(settings)));
  } catch {
    // Not kept (storage full or unavailable); the settings still hold for this session.
  }
}

/** The collections an automatic backup holds: those not unticked in the Backup dialog. */
export function backedUpCollections(library, settings) {
  const excluded = new Set(settings.excluded);
  return library.collections.filter((collection) => !excluded.has(collection.id));
}

/** When the next automatic backup is due (a Date), or null while they are off. */
export function nextBackupTime(settings) {
  if (!settings.enabled) return null;
  const days = backupIntervals.find((item) => item.value === settings.interval)?.days || 7;
  const last = settings.lastBackup ? Date.parse(settings.lastBackup) : NaN;
  return Number.isFinite(last) ? new Date(last + days * day) : new Date(0);
}

/** Whether an automatic backup is due at `now`. */
export function backupDue(settings, now = new Date()) {
  const next = nextBackupTime(settings);
  return Boolean(next) && next.getTime() <= now.getTime();
}

/** Biloba_library_backup_YYYY-MM-DD.zip, by the local date. @param {Date} [date] */
export function libraryBackupName(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `Biloba_library_backup_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}
