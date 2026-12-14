import { t } from "../i18nCore.js";
// Store each checkpoint in a TOML comment immediately after the library header.
// A normal Biloba reader ignores these lines and still opens the current project.
const marker = "# biloba_version ";
export function unpackVersions(text) {
  const lineEnd = text.indexOf("\n");
  let start = text.startsWith("biloba_library = ") && lineEnd >= 0 ? lineEnd + 1 : 0;
  const versions = [];
  while (text.startsWith(marker, start)) {
    const end = text.indexOf("\n", start);
    if (end < 0) throw new Error(t("Invalid BBA project"));
    const version = JSON.parse(text.slice(start + marker.length, end));
    if (typeof version.text !== "string" || typeof version.id !== "string" || !version.info?.trees) {
      throw new Error(t("Invalid BBA project"));
    }
    versions.push(version);
    start = end + 1;
  }
  return { versions, body: text.slice(start) };
}
export function versionLines(versions) {
  return versions.map((version) => marker + JSON.stringify(version) + "\n").join("");
}
export function checkpoint(text, info, name) {
  const { versions: _summary, ...metadata } = info;
  return { id: crypto.randomUUID(), date: new Date().toISOString(), name, info: metadata, text };
}

export function editVersion(versions, id, change) {
  const selected = versions.filter((version) => version.id === id);
  if (selected.length !== 1) throw Error(t("Version unavailable"));
  if (change.type === "delete") return versions.filter((version) => version.id !== id);
  if (change.type !== "rename" || !change.name?.trim()) throw Error(t("Version unavailable"));
  return versions.map((version) =>
    version.id === id ? { ...version, name: change.name.trim() } : version,
  );
}
