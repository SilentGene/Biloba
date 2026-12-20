# Storing projects in a private GitHub repository

The Biloba desktop app can save project files (`.biloba.toml`) to the user's **own** GitHub repository and open trees and projects from it. No Biloba server is involved.

## What the user does

1. Click **Open → GitHub…** or **Save As → GitHub…**.
2. The first time, click **Sign in with GitHub**. Biloba shows an 8-character code; click **Copy code and open GitHub**, paste the code in the browser and authorize.
3. Click **Choose repositories** and install the Biloba App on a repository on GitHub (a private one is recommended), then go back to Biloba and click **Refresh**.
4. Pick a repository and a folder, then open a file, or type a file name to save.

After that:
- A file opened from GitHub is saved back to the same file with Ctrl+S. Every save is a commit in the repository, so Git keeps the version history.
- These files also appear under **Recent** in the Library, with addresses like `github:owner/repo/path/file.toml`, and can be put in collections (see {doc}`../user-guide/library`).
- If the file was changed elsewhere (another computer, the GitHub website) after it was opened, saving is refused so that those changes are not overwritten. Use Save As to keep a separate copy.

## For developers: registering the GitHub App (once)

1. GitHub → Settings → Developer settings → GitHub Apps → **New GitHub App**.
2. Fill in:
   - **GitHub App name**: for example `Biloba Trees` (this gives a slug such as `biloba-trees`).
   - **Homepage URL**: the project's home page.
   - **Callback URL**: leave empty.
   - Untick **Expire user authorization tokens**. When ticked, tokens expire after 8 hours and refreshing them needs the client secret, which a desktop app cannot keep. Unticked, users sign in only once.
   - Tick **Enable Device Flow**.
   - **Webhook**: untick Active.
   - **Repository permissions → Contents**: Read and write (Metadata: Read-only is added automatically). No other permissions are needed.
   - **Where can this GitHub App be installed?**: Any account.
3. After creating it, copy the **Client ID** (like `Iv23li…`) from the App's page.
4. Put the Client ID and the slug into `src-tauri/.cargo/config.toml`:

   ```toml
   [env]
   BILOBA_GITHUB_CLIENT_ID = "Iv23li..."
   BILOBA_GITHUB_APP_SLUG = "biloba-trees"
   ```

   Both values are public and can be committed. They are compiled into the program (`option_env!`), so after changing them run `npm run dev` / `npm run tauri:build` again. If they are empty, the GitHub menu items still appear, but the dialog says this build has no GitHub sign-in.

## Implementation

- `src-tauri/src/github.rs`: device-flow sign-in, token storage (`keyring`, the system credential store: Windows Credential Manager / macOS Keychain / Linux Secret Service), and listing, reading and writing through the GitHub Contents API. **The token stays on the Rust side; the web page never sees it.** Repository names and paths are checked on the Rust side before they go into a URL.
- `src/githubStorage.js`: calls these commands from the front end and remembers the version (blob sha) of every opened file for conflict detection.
- `src/desktopApi.js`: `readFiles` / `writeTextFile` / `saveProject` send `github:` paths to GitHub, so the Library and Ctrl+S need no special handling.
- `src/io/githubPaths.js`: parses `github:` paths (unit tested).
- `src/app/hooks/useGitHubStorage.js` + `src/app/dialogs/GitHubDialog.jsx`: the dialog.
- The browser version (`npm run dev:vite`, GitHub Pages) does not have this feature, because GitHub's sign-in endpoints do not allow cross-origin calls from a browser.

## Limits

- At most 100 MB per file (files over 1 MB are read through the Git blob API).
- At most 5,000 GitHub API requests per user per hour.
- Access to GitHub from mainland China can be unreliable; Gitee or WebDAV could be added later behind the same interface as `githubStorage.js`.
- Building on Linux needs `libdbus-1-dev` (the Secret Service backend of `keyring`).
