import test from "node:test";
import assert from "node:assert/strict";
import {
  backedUpCollections, backupDue, defaultBackupSettings, libraryBackupName, nextBackupTime, normalizeBackupSettings,
  readBackupSettings, writeBackupSettings
} from "../src/io/libraryBackup.js";

function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)) };
}

test("automatic backups are off by default and never on without a folder", () => {
  assert.equal(defaultBackupSettings().enabled, false);
  assert.equal(normalizeBackupSettings({ enabled: true, folder: "  " }).enabled, false);
  assert.equal(normalizeBackupSettings({ enabled: true, folder: "D:\\Backups" }).enabled, true);
  assert.deepEqual(normalizeBackupSettings("nonsense"), defaultBackupSettings());
  const odd = normalizeBackupSettings({ interval: "2y", keep: 7, lastBackup: "not a date" });
  assert.equal(odd.interval, "1w");
  assert.equal(odd.keep, 10);
  assert.equal(odd.lastBackup, null);
});

test("a backup is due once its interval has passed since the last one", () => {
  const settings = { ...defaultBackupSettings(), enabled: true, folder: "D:\\B", interval: "3d", lastBackup: "2026-12-01T08:00:00.000Z" };
  assert.equal(nextBackupTime(settings).toISOString(), "2026-12-04T08:00:00.000Z");
  assert.equal(backupDue(settings, new Date("2026-12-04T07:59:00.000Z")), false);
  assert.equal(backupDue(settings, new Date("2026-12-04T08:00:00.000Z")), true);
  assert.equal(backupDue({ ...settings, lastBackup: null }), true, "the first backup is due at once");
  assert.equal(backupDue({ ...settings, enabled: false }), false);
  assert.equal(nextBackupTime({ ...settings, interval: "1m" }).toISOString(), "2026-12-31T08:00:00.000Z");
});

test("settings are kept in storage", () => {
  const storage = memoryStorage();
  assert.deepEqual(readBackupSettings(storage), defaultBackupSettings());
  writeBackupSettings({ enabled: true, folder: "D:\\B", interval: "1d", keep: 0, lastBackup: "2026-12-21T00:00:00.000Z" }, storage);
  assert.deepEqual(readBackupSettings(storage), {
    enabled: true, folder: "D:\\B", interval: "1d", keep: 0, lastBackup: "2026-12-21T00:00:00.000Z", excluded: []
  });
});

test("automatic backups leave out the unticked collections; new ones are in", () => {
  const library = { collections: [{ id: "a" }, { id: "b" }, { id: "new" }] };
  const settings = normalizeBackupSettings({ excluded: ["b", "b", 3, ""] });
  assert.deepEqual(settings.excluded, ["b"]);
  assert.deepEqual(backedUpCollections(library, settings).map((collection) => collection.id), ["a", "new"]);
});

test("automatic backups have their own file name", () => {
  assert.equal(libraryBackupName(new Date(2026, 0, 5)), "Biloba_library_backup_2026-01-05.zip");
});
