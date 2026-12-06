// Copies the version from package.json into src-tauri/Cargo.toml and Cargo.lock.
// Runs from the "version" script, so `npm version 1.2.3` updates every file before it commits.
// tauri.conf.json needs no change: its "version" points at ../package.json.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { name, version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

function replaceOnce(path, pattern, replacement) {
  const url = new URL(path, root);
  const text = readFileSync(url, "utf8");
  if (!pattern.test(text)) throw new Error(`No version found in ${path}`);
  writeFileSync(url, text.replace(pattern, replacement));
}

// The first `version = ` in Cargo.toml is the one under [package].
replaceOnce("src-tauri/Cargo.toml", /^version = "[^"]*"/m, `version = "${version}"`);
replaceOnce(
  "src-tauri/Cargo.lock",
  new RegExp(`(^name = "${name}"\\r?\\nversion = )"[^"]*"`, "m"),
  `$1"${version}"`
);
console.log(`Cargo.toml and Cargo.lock set to ${version}`);
