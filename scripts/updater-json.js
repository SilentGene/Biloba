// Writes latest.json, the file the desktop app's updater reads (plugins.updater in
// tauri.conf.json), from the update signatures of a release. The release workflow runs it
// once after every platform has uploaded its packages; letting each build job write
// latest.json itself made them clash when two finished at the same time.
//
//   node scripts/updater-json.js <tag> <folder with the .sig files> [notes file] > latest.json
//
// The platform keys and the packages they point to are the ones tauri-action used.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ARCHES = { aarch64: "aarch64", arm64: "aarch64", x64: "x86_64", amd64: "x86_64", x86_64: "x86_64" };

// Every platform the release must cover; a missing one fails the job instead of silently
// leaving those users without updates.
export const REQUIRED_PLATFORMS = ["windows-x86_64", "darwin-aarch64", "darwin-x86_64", "linux-x86_64"];

/** The updater platform keys a package file stands for, most specific first. */
export function updaterPlatforms(fileName) {
  const arch = (pattern) => ARCHES[fileName.match(pattern)?.[1]?.toLowerCase()];
  let found;
  if (fileName.endsWith(".app.tar.gz")) {
    found = arch(/_(aarch64|arm64|x64|x86_64)\.app\.tar\.gz$/i);
    return found ? [`darwin-${found}-app`, `darwin-${found}`] : [];
  }
  if (fileName.endsWith(".AppImage")) {
    found = arch(/_(amd64|x86_64|aarch64|arm64)\.AppImage$/i);
    return found ? [`linux-${found}-appimage`, `linux-${found}`] : [];
  }
  if (fileName.endsWith(".deb")) {
    found = arch(/_(amd64|arm64)\.deb$/i);
    return found ? [`linux-${found}-deb`] : [];
  }
  if (fileName.endsWith(".rpm")) {
    found = arch(/\.(x86_64|aarch64)\.rpm$/i);
    return found ? [`linux-${found}-rpm`] : [];
  }
  if (fileName.endsWith(".msi")) {
    found = arch(/_(x64|arm64)_[^_]+\.msi$/i);
    return found ? [`windows-${found}-msi`, `windows-${found}`] : [];
  }
  if (fileName.endsWith("-setup.exe")) {
    found = arch(/_(x64|arm64)-setup\.exe$/i);
    return found ? [`windows-${found}-nsis`] : [];
  }
  return [];
}

/**
 * @param {{ tag: string, repository: string, signatures: Record<string, string>, notes?: string, pubDate?: string }} release
 *   signatures maps each package file name to the text of its .sig file.
 */
export function updaterJson({ tag, repository, signatures, notes = "", pubDate = new Date().toISOString() }) {
  const platforms = {};
  for (const [fileName, signature] of Object.entries(signatures).sort(([a], [b]) => a.localeCompare(b))) {
    const url = `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(fileName)}`;
    for (const key of updaterPlatforms(fileName)) {
      if (!platforms[key]) platforms[key] = { signature: signature.trim(), url };
    }
  }
  const missing = REQUIRED_PLATFORMS.filter((key) => !platforms[key]);
  if (missing.length) throw new Error(`No update package for ${missing.join(", ")}`);
  const sorted = Object.fromEntries(Object.entries(platforms).sort(([a], [b]) => a.localeCompare(b)));
  return { version: tag.replace(/^v/, ""), notes, pub_date: pubDate, platforms: sorted };
}

function main([tag, folder, notesFile]) {
  if (!tag || !folder) throw new Error("Usage: node scripts/updater-json.js <tag> <sig folder> [notes file]");
  const repository = process.env.GITHUB_REPOSITORY || "SilentGene/Biloba";
  const signatures = {};
  for (const name of readdirSync(folder)) {
    if (name.endsWith(".sig")) signatures[name.slice(0, -4)] = readFileSync(join(folder, name), "utf8");
  }
  const notes = notesFile ? readFileSync(notesFile, "utf8").trim() : "";
  process.stdout.write(`${JSON.stringify(updaterJson({ tag, repository, signatures, notes }), null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main(process.argv.slice(2));
