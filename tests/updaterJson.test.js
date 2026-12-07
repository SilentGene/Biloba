import assert from "node:assert/strict";
import test from "node:test";
import { updaterJson, updaterPlatforms } from "../scripts/updater-json.js";

const files = [
  "Biloba-0.6.1-1.x86_64.rpm",
  "Biloba_0.6.1_amd64.AppImage",
  "Biloba_0.6.1_amd64.deb",
  "Biloba_0.6.1_x64-setup.exe",
  "Biloba_0.6.1_x64_en-US.msi",
  "Biloba_aarch64.app.tar.gz",
  "Biloba_x64.app.tar.gz"
];

test("maps each update package to the platforms tauri-action used", () => {
  assert.deepEqual(updaterPlatforms("Biloba_aarch64.app.tar.gz"), ["darwin-aarch64-app", "darwin-aarch64"]);
  assert.deepEqual(updaterPlatforms("Biloba_0.6.1_amd64.AppImage"), ["linux-x86_64-appimage", "linux-x86_64"]);
  assert.deepEqual(updaterPlatforms("Biloba_0.6.1_x64_en-US.msi"), ["windows-x86_64-msi", "windows-x86_64"]);
  assert.deepEqual(updaterPlatforms("Biloba_0.6.1_x64-setup.exe"), ["windows-x86_64-nsis"]);
  assert.deepEqual(updaterPlatforms("Biloba_0.6.1_aarch64.dmg"), []);
});

test("writes latest.json with every platform, its signature and download address", () => {
  const signatures = Object.fromEntries(files.map((name) => [name, `sig of ${name}\n`]));
  const json = updaterJson({ tag: "v0.6.1", repository: "owner/repo", signatures, notes: "Notes", pubDate: "2026-01-01T00:00:00Z" });
  assert.equal(json.version, "0.6.1");
  assert.equal(json.notes, "Notes");
  assert.deepEqual(Object.keys(json.platforms), [
    "darwin-aarch64", "darwin-aarch64-app", "darwin-x86_64", "darwin-x86_64-app",
    "linux-x86_64", "linux-x86_64-appimage", "linux-x86_64-deb", "linux-x86_64-rpm",
    "windows-x86_64", "windows-x86_64-msi", "windows-x86_64-nsis"
  ]);
  assert.deepEqual(json.platforms["windows-x86_64"], {
    signature: "sig of Biloba_0.6.1_x64_en-US.msi",
    url: "https://github.com/owner/repo/releases/download/v0.6.1/Biloba_0.6.1_x64_en-US.msi"
  });
});

test("refuses a release that misses a platform", () => {
  const signatures = Object.fromEntries(files.filter((name) => !name.endsWith(".AppImage")).map((name) => [name, "sig"]));
  assert.throws(() => updaterJson({ tag: "v1.0.0", repository: "owner/repo", signatures }), /linux-x86_64/);
});
