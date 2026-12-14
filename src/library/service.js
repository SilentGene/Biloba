import { msg, t } from "../i18nCore.js";
import { invoke as nativeInvoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
const translatedErrors = new Set([
  msg("Invalid BBA project"),
  msg("Invalid folder"),
  msg("A project with this name already exists"),
  msg("Archive exceeds 512 MiB"),
  msg("Choose another library location"),
  msg("Use at most three folder levels when creating folders"),
  msg("Choose library location"),
  msg("Invalid project name"),
  msg("Refresh and reopen the project"),
  msg("Use a gzip-compressed .bba project"),
]);
async function invoke(command, args) {
  try {
    return await nativeInvoke(command, args);
  } catch (error) {
    const message = String(error);
    if (message.startsWith("Invalid BBA project: "))
      throw Error(t("Invalid BBA project") + " · " + message.slice(21));
    throw Error(translatedErrors.has(message) ? t(message) : message);
  }
}
export function desktopLibrary() {
  return {
    getRoot: () => invoke("library_root"),
    choose: async () => {
      const path = await open({ directory: true, multiple: false, title: t("Choose library location") });
      return path ? invoke("library_set_root", { path }) : null;
    },
    list: (known) => invoke("library_list", { known }),
    mkdir: (parent, name) => invoke("library_mkdir", { parent, name }),
    trash: (rel, expected) => invoke("library_trash", { rel, expected }),
    move: (rel, dir, expected) => invoke("library_move", { rel, dir, expected }),
    read: (rel) => invoke("library_read", { rel }),
    write: (args) => invoke("library_write", args),
    export: async (content, name) => {
      let path = await save({
        defaultPath: name,
        filters: [{ name: t("Biloba project"), extensions: ["bba"] }],
      });
      if (!path) return false;
      if (!/\.bba$/i.test(path)) throw Error(t("Use a gzip-compressed .bba project"));
      await invoke("export_bba", { path, content });
      return path;
    },
  };
}
