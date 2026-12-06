# Installation

## Desktop app

Build the installable package for your system with `npm run tauri:build` (see
[Building from source](#building-from-source)). The desktop app reads and writes files directly and can store projects in a GitHub repository
(see {doc}`../development/github-storage`).

## Web version

The same app also runs in a browser (see the README's *Web version (GitHub Pages)* section).
Files are opened and saved through the browser; GitHub storage needs the desktop app.

## Building from source

You need Node.js 24 and, for the desktop app, the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) (Rust toolchain).

```bash
npm install
npm run dev          # desktop app with hot reload
npm run tauri:build  # installable desktop packages
```
