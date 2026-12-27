import { invoke } from "@tauri-apps/api/core";
import { gitHubPath, parseGitHubPath } from "./io/githubPaths.js";
import { t } from "./i18nCore.js";

// The GitHub side of window.biloba (desktop app only). Requests and the access token stay in
// the Rust side (src-tauri/src/github.rs); this file only remembers which version of each
// opened file was read, so saving back can detect that someone changed it meanwhile.

const versionByPath = new Map();

function fileName(path) {
  return path.split("/").pop() || path;
}

function extension(name) {
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index).toLowerCase() : "";
}

async function readFile(fullPath) {
  const location = parseGitHubPath(fullPath);
  if (!location) throw new Error(t("Not a GitHub file: {path}", { path: fullPath }));
  const file = await invoke("github_read", location);
  versionByPath.set(fullPath, file.sha);
  const name = fileName(location.path);
  return { path: fullPath, name, ext: extension(name), content: file.content };
}

// The file as it is now, to merge into before writing over it. The version is not remembered:
// writeFile still has to notice when the file changed after it was opened.
async function readCurrentText(fullPath) {
  return (await invoke("github_read", parseGitHubPath(fullPath))).content;
}

async function writeFile(fullPath, content, { overwrite = false } = {}) {
  const location = parseGitHubPath(fullPath);
  if (!location) throw new Error(t("Not a GitHub file: {path}", { path: fullPath }));
  const sha = await invoke("github_write", {
    request: {
      ...location,
      content,
      sha: overwrite ? null : versionByPath.get(fullPath) ?? null,
      overwrite,
      message: `Save ${fileName(location.path)} from Biloba`
    }
  });
  versionByPath.set(fullPath, sha);
  return fullPath;
}

export function gitHubStorage() {
  return {
    status: () => invoke("github_status"),
    startSignIn: () => invoke("github_device_start"),
    pollSignIn: (deviceCode) => invoke("github_device_poll", { deviceCode }),
    signOut: () => invoke("github_sign_out"),
    openPage: (page) => invoke("github_open_page", { page }),
    repositories: () => invoke("github_repositories"),
    list: (repo, path = "") => invoke("github_list", { repo, path }),
    path: gitHubPath,
    readFile,
    readCurrentText,
    readFiles: (paths) => Promise.all(paths.map(readFile)),
    writeFile
  };
}
