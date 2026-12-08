import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Input, Modal, Select, Spin } from "antd";
import { File, Folder, FolderPlus, FolderUp, Lock } from "lucide-react";
import { useAppContext } from "../AppContext.js";
import {
  gitHubPath,
  isOpenableRepoFile,
  joinRepoPath,
  parentRepoFolder,
  projectFileNameForRepo,
  repoFolderName
} from "../../io/githubPaths.js";
import { defaultExportFileName } from "../../io/exportFileName.js";
import { t } from "../../i18n.jsx";

const locationStorageKey = "biloba.github.location";

function readLastLocation() {
  try {
    const value = JSON.parse(window.localStorage?.getItem(locationStorageKey) || "null");
    return value && typeof value.repo === "string" ? { repo: value.repo, folder: String(value.folder || "") } : null;
  } catch {
    return null;
  }
}

function writeLastLocation(repo, folder) {
  try {
    window.localStorage?.setItem(locationStorageKey, JSON.stringify({ repo, folder }));
  } catch {
    // Remembering the folder is only a convenience.
  }
}

function errorText(error) {
  return String(error?.message || error || t("Unknown error"));
}

// Open a file from, or save the project to, a GitHub repository.
export function GitHubDialog() {
  const { gitHubDialog, setGitHubDialog, t } = useAppContext();
  return (
    <Modal
      title={gitHubDialog === "save" ? t("Save project to GitHub") : t("Open from GitHub")}
      open={Boolean(gitHubDialog)}
      onCancel={() => setGitHubDialog(null)}
      footer={null}
      width={600}
      destroyOnHidden
    >
      {gitHubDialog && <GitHubBrowser mode={gitHubDialog} />}
    </Modal>
  );
}

function GitHubBrowser({ mode }) {
  const { activeTree, openFromGitHub, saveToGitHub, setGitHubDialog, t } = useAppContext();
  const github = window.biloba?.github;
  const [account, setAccount] = useState({ loading: true });
  const [signIn, setSignIn] = useState(null);
  const [repositories, setRepositories] = useState(null);
  const [repo, setRepo] = useState(null);
  const [folder, setFolder] = useState("");
  const [entries, setEntries] = useState(null);
  const [fileName, setFileName] = useState(() => defaultExportFileName(activeTree, "toml"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Folders made with "New folder" exist only here until a file is saved in them, because Git
  // cannot store an empty folder. Kept as "owner/repo/path" so switching repository keeps them apart.
  const [newFolders, setNewFolders] = useState([]);
  const [folderDraft, setFolderDraft] = useState(null);
  const pollTimer = useRef(null);
  const isNewFolder = Boolean(repo && folder && newFolders.includes(`${repo}/${folder}`));

  useEffect(() => {
    let cancelled = false;
    github.status()
      .then((status) => { if (!cancelled) setAccount({ ...status, loading: false }); })
      .catch((reason) => { if (!cancelled) { setAccount({ loading: false, configured: true }); setError(errorText(reason)); } });
    return () => {
      cancelled = true;
      window.clearTimeout(pollTimer.current);
    };
  }, [github]);

  const loadRepositories = useCallback(async () => {
    setError(null);
    try {
      const list = (await github.repositories())
        .slice()
        .sort((a, b) => a.full_name.localeCompare(b.full_name, undefined, { sensitivity: "base", numeric: true }));
      setRepositories(list);
      const last = readLastLocation();
      const remembered = last && list.find((item) => item.full_name === last.repo);
      const first = remembered || list[0];
      setRepo(first?.full_name || null);
      setFolder(remembered ? last.folder : "");
    } catch (reason) {
      setRepositories([]);
      setError(errorText(reason));
    }
  }, [github]);

  useEffect(() => {
    if (account.login) void loadRepositories();
  }, [account.login, loadRepositories]);

  useEffect(() => {
    if (!repo) {
      setEntries(null);
      return undefined;
    }
    setFolderDraft(null);
    if (isNewFolder) {
      setEntries([]);
      return undefined;
    }
    let cancelled = false;
    setEntries(null);
    setError(null);
    github.list(repo, folder)
      .then((items) => {
        if (cancelled) return;
        setEntries(items);
        writeLastLocation(repo, folder);
      })
      .catch((reason) => {
        if (cancelled) return;
        // A remembered folder may have been removed on GitHub meanwhile: go back to the top.
        if (folder && /answered 404:/.test(errorText(reason))) {
          setFolder("");
          return;
        }
        setEntries([]);
        setError(errorText(reason));
      });
    return () => { cancelled = true; };
  }, [github, repo, folder, isNewFolder]);

  async function startSignIn() {
    setError(null);
    try {
      const code = await github.startSignIn();
      setSignIn(code);
      const deadline = Date.now() + code.expires_in * 1000;
      let interval = code.interval;
      const poll = async () => {
        if (Date.now() > deadline) {
          setSignIn(null);
          setError(t("The sign-in code expired. Try again."));
          return;
        }
        try {
          const result = await github.pollSignIn(code.device_code);
          if (result.status === "done") {
            setSignIn(null);
            setAccount((value) => ({ ...value, login: result.login }));
            return;
          }
          if (result.status === "expired" || result.status === "denied") {
            setSignIn(null);
            setError(result.status === "denied" ? t("Sign-in was cancelled on GitHub.") : t("The sign-in code expired. Try again."));
            return;
          }
          if (result.status === "slow_down") interval += 5;
        } catch (reason) {
          setSignIn(null);
          setError(errorText(reason));
          return;
        }
        pollTimer.current = window.setTimeout(poll, interval * 1000);
      };
      pollTimer.current = window.setTimeout(poll, interval * 1000);
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  async function copyCodeAndOpenGitHub() {
    try {
      await navigator.clipboard?.writeText(signIn.user_code);
    } catch {
      // The code is shown on screen; copying it is only a convenience.
    }
    github.openPage("device").catch((reason) => setError(errorText(reason)));
  }

  async function signOut() {
    window.clearTimeout(pollTimer.current);
    await github.signOut();
    setAccount((value) => ({ ...value, login: null }));
    setRepositories(null);
    setRepo(null);
    setEntries(null);
  }

  async function run(operation) {
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  const projectName = projectFileNameForRepo(fileName);
  const targetPath = projectName ? joinRepoPath(folder, projectName) : null;
  const existingFile = targetPath && entries?.find((entry) => entry.path === targetPath);

  const pendingFolders = newFolders
    .filter((key) => key.startsWith(`${repo}/`))
    .map((key) => key.slice(repo.length + 1))
    .filter((path) => parentRepoFolder(path) === folder && !(entries || []).some((entry) => entry.path === path))
    .map((path) => ({ name: path.split("/").pop(), path, kind: "dir", size: 0, isNew: true }));
  const visibleEntries = [...(entries || []), ...pendingFolders]
    .filter((entry) => entry.kind === "dir" || (entry.kind === "file" && (mode === "open" ? isOpenableRepoFile(entry.name) : /\.toml$/i.test(entry.name))))
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1));

  const folderDraftName = folderDraft === null ? null : repoFolderName(folderDraft);

  function createFolder() {
    if (!folderDraftName) return;
    const path = joinRepoPath(folder, folderDraftName);
    const exists = (entries || []).some((entry) => entry.path === path && entry.kind === "dir");
    if (!exists) setNewFolders((items) => (items.includes(`${repo}/${path}`) ? items : [...items, `${repo}/${path}`]));
    setFolderDraft(null);
    setFolder(path);
  }

  function chooseEntry(entry) {
    if (entry.kind === "dir") {
      setFolder(entry.path);
    } else if (mode === "open") {
      void run(() => openFromGitHub(gitHubPath(repo, entry.path)));
    } else {
      setFileName(entry.name);
    }
  }

  if (!github) return <Alert type="info" showIcon message={t("GitHub storage is available in the desktop app only.")} />;
  if (account.loading) return <div className="github-dialog-center"><Spin /></div>;
  if (account.configured === false) {
    return <Alert type="warning" showIcon message={t("This copy of Biloba was built without GitHub sign-in.")} />;
  }

  if (!account.login) {
    return (
      <div className="github-dialog">
        <p>{t("Keep your projects in a private repository of your own GitHub account. Biloba can only reach the repositories you give it access to.")}</p>
        {signIn ? (
          <div className="github-device-code">
            <span>{t("Enter this code on GitHub:")}</span>
            <code>{signIn.user_code}</code>
            <Button type="primary" onClick={copyCodeAndOpenGitHub}>{t("Copy code and open GitHub")}</Button>
            <span className="github-dialog-muted"><Spin size="small" /> {t("Waiting for you to approve Biloba on GitHub…")}</span>
          </div>
        ) : (
          <Button type="primary" onClick={startSignIn}>{t("Sign in with GitHub")}</Button>
        )}
        {error && <Alert type="error" showIcon message={error} />}
      </div>
    );
  }

  const breadcrumbs = folder ? folder.split("/") : [];
  const selectedRepository = repositories?.find((item) => item.full_name === repo);

  return (
    <div className="github-dialog">
      <div className="github-dialog-account">
        <span>{t("Signed in as {login}", { login: account.login })}</span>
        <span className="github-dialog-links">
          {account.install_url && (
            <Button type="link" size="small" onClick={() => github.openPage("install").catch((reason) => setError(errorText(reason)))}>
              {t("Choose repositories")}
            </Button>
          )}
          <Button type="link" size="small" onClick={loadRepositories}>{t("Refresh")}</Button>
          <Button type="link" size="small" onClick={signOut}>{t("Sign out")}</Button>
        </span>
      </div>

      {repositories === null ? (
        <div className="github-dialog-center"><Spin /></div>
      ) : repositories.length === 0 ? (
        <Alert
          type="info"
          showIcon
          message={t("Biloba has no access to a repository yet.")}
          description={t("Create a private repository on GitHub, then use “Choose repositories” to give Biloba access to it, and press Refresh.")}
        />
      ) : (
        <>
          <Select
            className="github-dialog-repo"
            showSearch
            value={repo}
            onChange={(value) => { setRepo(value); setFolder(""); }}
            options={repositories.map((item) => ({
              value: item.full_name,
              label: (
                <span className="github-repo-option">
                  {item.full_name}
                  {item.private && <Lock size={12} aria-label={t("Private")} />}
                </span>
              )
            }))}
            optionFilterProp="value"
          />
          {mode === "save" && selectedRepository && !selectedRepository.private && (
            <Alert
              type="warning"
              showIcon
              message={t("This repository is public: anyone can see the files you save here, including earlier versions in its history.")}
            />
          )}
          <div className="github-dialog-path">
            <button type="button" onClick={() => setFolder("")}>{repo}</button>
            {breadcrumbs.map((part, index) => (
              <span key={index}>
                {" / "}
                <button type="button" onClick={() => setFolder(breadcrumbs.slice(0, index + 1).join("/"))}>{part}</button>
              </span>
            ))}
            {mode === "save" && (
              <Button
                className="github-new-folder"
                type="link"
                size="small"
                icon={<FolderPlus size={14} />}
                disabled={folderDraft !== null || entries === null}
                onClick={() => setFolderDraft("")}
              >
                {t("New folder")}
              </Button>
            )}
          </div>
          <div className="github-file-list" role="list">
            {entries === null ? (
              <div className="github-dialog-center"><Spin /></div>
            ) : (
              <>
                {folderDraft !== null && (
                  <div className="github-file-row github-folder-draft">
                    <FolderPlus size={15} />
                    <Input
                      size="small"
                      autoFocus
                      value={folderDraft}
                      placeholder={t("Folder name")}
                      status={folderDraft && !folderDraftName ? "error" : undefined}
                      onChange={(event) => setFolderDraft(event.target.value)}
                      onPressEnter={createFolder}
                      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setFolderDraft(null); } }}
                    />
                    <Button size="small" type="primary" disabled={!folderDraftName} onClick={createFolder}>{t("Create")}</Button>
                    <Button size="small" onClick={() => setFolderDraft(null)}>{t("Cancel")}</Button>
                  </div>
                )}
                {folder && (
                  <button type="button" className="github-file-row" onClick={() => setFolder(parentRepoFolder(folder))}>
                    <FolderUp size={15} /> <span>..</span>
                  </button>
                )}
                {visibleEntries.map((entry) => (
                  <button
                    key={entry.path}
                    type="button"
                    className={`github-file-row ${mode === "save" && entry.path === targetPath ? "selected" : ""}`}
                    disabled={busy}
                    onClick={() => chooseEntry(entry)}
                  >
                    {entry.kind === "dir" ? <Folder size={15} /> : <File size={15} />}
                    <span>{entry.name}</span>
                    {entry.isNew && <span className="github-dialog-muted">{t("new")}</span>}
                    {entry.kind === "file" && <span className="github-dialog-muted">{(entry.size / 1024).toFixed(1)} KB</span>}
                  </button>
                ))}
                {isNewFolder && (
                  <div className="github-dialog-muted github-file-empty">
                    {t("New folder: it is created on GitHub when you save a file in it.")}
                  </div>
                )}
                {!visibleEntries.length && !folder && folderDraft === null && (
                  <div className="github-dialog-muted github-file-empty">
                    {mode === "open" ? t("No tree or project files here yet.") : t("This folder is empty.")}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {mode === "save" && repo && (
        <div className="github-save-row">
          <Input
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
            onPressEnter={() => targetPath && void run(() => saveToGitHub(gitHubPath(repo, targetPath), Boolean(existingFile)))}
            placeholder="project.biloba.toml"
            status={projectName ? undefined : "error"}
          />
          <Button
            type="primary"
            danger={Boolean(existingFile)}
            loading={busy}
            disabled={!targetPath}
            onClick={() => void run(() => saveToGitHub(gitHubPath(repo, targetPath), Boolean(existingFile)))}
          >
            {existingFile ? t("Replace") : t("Save")}
          </Button>
        </div>
      )}
      {mode === "save" && existingFile && (
        <span className="github-dialog-muted">{t("A file with this name exists. Saving replaces it; the old version stays in the repository history.")}</span>
      )}
      {mode === "open" && busy && <span className="github-dialog-muted"><Spin size="small" /> {t("Opening…")}</span>}
      {error && <Alert type="error" showIcon message={error} closable onClose={() => setError(null)} />}
      <div className="github-dialog-footer">
        <Button onClick={() => setGitHubDialog(null)}>{t("Cancel")}</Button>
      </div>
    </div>
  );
}
