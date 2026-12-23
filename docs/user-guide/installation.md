# Installation

## Desktop app

Every Biloba release is built by GitHub Actions into ready-to-install packages for Windows, macOS
and Linux. Download the one for your system from the
[Releases page](https://github.com/SilentGene/Biloba/releases/latest) (under *Assets*) and install
it as usual; nothing has to be built.

| File name ends with | System | How to install |
|---|---|---|
| `_x64-setup.exe` | Windows 10/11 (64-bit) | Recommended for Windows. Double-click and follow the installer. |
| `_x64_en-US.msi` | Windows 10/11 (64-bit) | The same app as a Windows Installer package, for example for installing on many computers. |
| `_aarch64.dmg` | macOS on Apple silicon (M1, M2, M3, M4, …) | Open it and drag Biloba into Applications; see [macOS](#macos) below. |
| `_x64.dmg` | macOS on an Intel processor | As above. |
| `_amd64.deb` | Debian, Ubuntu, Linux Mint and other Debian-based Linux | `sudo apt install ./Biloba_<version>_amd64.deb` |
| `.x86_64.rpm` | Fedora, RHEL, openSUSE and other RPM-based Linux | `sudo dnf install ./Biloba-<version>-1.x86_64.rpm` |
| `_amd64.AppImage` | Any 64-bit Linux | No installation: `chmod +x Biloba_<version>_amd64.AppImage`, then run it. |

Not sure which Mac you have? Apple menu → About This Mac: *Chip: Apple M…* means Apple silicon,
*Processor: Intel* means Intel.

The other files of a release (`.sig`, `.app.tar.gz` and `latest.json`) are used by the app's own
updater; you do not need to download them.

The desktop app reads and writes files directly and can store projects in a GitHub repository
(see {doc}`../development/github-storage`).

### macOS

Biloba is not signed with an Apple Developer certificate, so macOS blocks it the first time it is
opened, with a message such as *"Biloba" is damaged and can't be opened* or *Apple could not
verify "Biloba" is free of malware*. The app is fine; macOS only refuses apps that were not
notarized by Apple. To open it:

1. Open the `.dmg` and drag **Biloba** into the **Applications** folder.
2. Open **Terminal** (Applications → Utilities) and run:

   ```bash
   xattr -cr /Applications/Biloba.app
   ```

   This removes the "downloaded from the internet" mark that makes macOS block the app.
3. Open Biloba from Applications as usual. This is needed once for each `.dmg` you install.

Without Terminal: try to open Biloba once, close the message, then go to System Settings →
Privacy & Security, scroll down to the note about Biloba and click **Open Anyway**, then confirm
with your password. If macOS says the app is *damaged*, only the Terminal command helps.

### Windows

The Windows installers are not signed either. If Windows shows *Windows protected your PC*, click
**More info**, then **Run anyway**.

### Opening files from the file manager

Double-click a tree or project file to open it in Biloba, or right-click it and choose **Open with**
→ **Biloba**. If Biloba is already running, the file opens in that window; a file that is already
open is shown, not opened twice. While a dialog is waiting for an answer, the file opens after you
close it.

- **Windows**: the `-setup.exe` installer makes Biloba the default program for tree files (`.nwk`,
  `.newick`, `.tree`, `.tre`, `.treefile`, `.contree`, `.nhx`, `.trees`, `.nex`, `.nexus`, `.nxs`,
  `.phyloxml`, `.nexml`) only where no other program is; elsewhere, and for `.toml` projects,
  Biloba is listed under **Open with**. The `.msi` only adds Biloba to **Open with**.
- **macOS**: the same types, and `.toml`, `.txt`, `.xml` and `.json`, list Biloba under
  **Open With**. To always use it, choose **Get Info** → **Open with** → **Change All…**.
- **Linux**: the `.deb` and `.rpm` packages register the tree files and `.biloba.toml`
  projects. The AppImage registers nothing with the system.

A file can also be named on the command line, on Windows for example `biloba.exe tree.nwk`.

### Updates

The desktop app checks for a newer version a few seconds after it starts and shows a small
notice when one exists; Preferences → Check for Updates checks again. Updates are downloaded and
installed from inside the app, and Biloba restarts when it is done.

## Web version

The same app also runs in a browser, with nothing to install:
[silentgene.github.io/Biloba/app](https://silentgene.github.io/Biloba/app/). Trees and datasets are
handled on your own computer; files are opened and saved through the browser. GitHub storage
needs the desktop app.
