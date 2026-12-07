// Copies the version from package.json into src-tauri/Cargo.toml, Cargo.lock and CITATION.cff.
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
// CITATION.cff: the version and today's date (the day the version is tagged) as its release date.
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((part) => String(part).padStart(2, "0"))
  .join("-");
replaceOnce("CITATION.cff", /^version: .*$/m, `version: "${version}"`);
replaceOnce("CITATION.cff", /^date-released: .*$/m, `date-released: ${today}`);
console.log(`Cargo.toml, Cargo.lock and CITATION.cff set to ${version}`);
