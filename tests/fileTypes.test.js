import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The file types Biloba registers with the system are declared once per installer format; these
// tests keep the lists in step.
const read = (name) => readFileSync(new URL(`../src-tauri/${name}`, import.meta.url), "utf8");
const associations = (name) => JSON.parse(read(name)).bundle.fileAssociations;
const sorted = (values) => [...new Set(values)].sort();
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match.slice(1).join(" "));

const linuxTypes = associations("tauri.linux.conf.json");
// Only Linux can tell .biloba.toml from other TOML files.
const extensions = sorted(linuxTypes.flatMap((type) => type.ext).filter((ext) => ext !== "biloba.toml"));

test("macOS declares the tree types, and the general ones trees also come in", () => {
  const mac = associations("tauri.macos.conf.json").flatMap((type) => type.ext);
  assert.equal(new Set(mac).size, mac.length);
  assert.deepEqual(sorted(mac), sorted([...extensions, "toml", "txt", "xml", "json"]));
});

test("the Windows installers register and remove the same types", () => {
  const nsh = read("windows/file-types.nsh");
  const free = all(nsh, /insertmacro BilobaTakeFreeFileType "(\w+)" "(Biloba\.\w+)"/g);
  const listed = all(nsh, /insertmacro BilobaAddFileType "(\w+)" "(Biloba\.\w+)"/g);
  const removed = all(nsh, /insertmacro BilobaRemoveFileType "(\w+)" "(Biloba\.\w+)"/g);
  assert.deepEqual(sorted(free.map((type) => type.split(" ")[0])), extensions);
  // .toml never gets Biloba as its default program.
  assert.deepEqual(listed, ["toml Biloba.Project"]);
  assert.deepEqual(sorted(removed), sorted([...free, ...listed]));

  const msi = all(read("windows/file-types.wxs"), /Classes\\\.(\w+)\\OpenWithProgids" Name="(Biloba\.\w+)"/g);
  assert.deepEqual(sorted(msi), sorted([...free, ...listed]));
});

test("the Linux file types match the ones the desktop entry names", () => {
  const xml = read("linux/biloba-mime.xml");
  const types = xml.split("<mime-type ").slice(1).map((part) => ({
    mimeType: part.match(/type="([^"]+)"/)[1],
    ext: all(part, /<glob pattern="\*\.([\w.]+)"/g)
  }));
  assert.deepEqual(types, linuxTypes.map(({ mimeType, ext }) => ({ mimeType, ext })));
  // Without %F the desktop would not pass the files.
  assert.match(read("linux/biloba.desktop"), /^Exec=\{\{exec\}\} %F$/m);
});
