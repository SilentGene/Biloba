import { useState } from "react";
import { t } from "../../i18nCore.js";

// Opening files from, and saving projects to, the user's own GitHub repository.
// The dialog (GitHubDialog.jsx) handles sign-in and browsing; this hook only opens it and
// does the opening/saving once a file is chosen.
export function useGitHubStorage({ importPayloads, saveProjectToGitHub, setOpenMenu, setStatus }) {
  const [gitHubDialog, setGitHubDialog] = useState(null);
  const gitHubAvailable = typeof window !== "undefined" && Boolean(window.biloba?.github);

  function openGitHubDialog(mode) {
    setOpenMenu(null);
    if (gitHubAvailable) setGitHubDialog(mode);
  }

  // Errors are thrown to the dialog, which shows them next to the file list.
  async function openFromGitHub(fullPath) {
    setStatus(t("Opening {path}", { path: fullPath }));
    const files = await window.biloba.github.readFiles([fullPath]);
    setGitHubDialog(null);
    await importPayloads(files);
  }

  async function saveToGitHub(fullPath, overwrite) {
    const saved = await saveProjectToGitHub(fullPath, overwrite);
    if (saved) setGitHubDialog(null);
    return saved;
  }

  return { gitHubAvailable, gitHubDialog, openFromGitHub, openGitHubDialog, saveToGitHub, setGitHubDialog };
}
