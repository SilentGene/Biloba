# Biloba

Biloba is a local desktop workbench for viewing and annotating phylogenetic trees. It runs offline as a [Tauri](https://tauri.app) app; your trees and data never leave your machine.

## Features

- Open Newick, Nexus, phyloXML, NeXML and phyJSON trees; several trees per file, each in its own tab.
- Rectangular, slanted, circular and unrooted layouts.
- Collapse, rotate, prune (Treemmer) and reroot (by hand, or midpoint, MinVAR or MAD).
- Annotate with datasets: leaf labels, node symbols, colored ranges, colored strips, heatmaps, bar charts and binary traits.
- Legends, a scale bar, and per-node styling.
- Export SVG, PNG and PDF; save everything as a Biloba project (`.toml`, or Nexus with an embedded project).
- Interface in English, Chinese (simplified and traditional), Japanese, Korean, Spanish, French and German.

## Development

You need Node.js 24 and, for the desktop app, the [Tauri prerequisites](https://tauri.app/start/prerequisites/) (Rust toolchain).

```bash
npm install
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the desktop app with hot reload |
| `npm run dev:vite` | Run only the web front end in a browser (files open through the browser) |
| `npm test` | Run the unit tests (`node --test`) |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check the JSDoc types in `model/`, `io/` and `state/` |
| `npm run check` | Lint, type check, test and build in one go |
| `npm run build` | Build the front end into `dist/` |
| `npm run tauri:build` | Build installable desktop packages |

## Web version (GitHub Pages)

The front end also runs in a plain browser, so Biloba can be published as a static site on GitHub Pages. The workflow `.github/workflows/pages.yml` runs the tests, builds the web version and the documentation into `dist/` and deploys it on every push to `main` (or by hand from the Actions tab).

To turn it on, open the repository's **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. The site is then served at:

| Address | What |
|---|---|
| `https://<owner>.github.io/<repo>/` | The web version |
| `https://<owner>.github.io/<repo>/docs/` | Documentation (English) |
| `https://<owner>.github.io/<repo>/docs/zh_CN/` | Documentation (Simplified Chinese) |

`base: "./"` in `vite.config.js` keeps asset paths relative, so the app works under that sub-path.

The web version is the same app with these differences:

- Files are opened and saved through the browser. In Chrome and Edge, Ctrl+S writes back to a file you opened or saved before; in other browsers saving downloads a copy.
- Files can still be dragged onto the window. GitHub storage needs the desktop app.
- Everything still runs locally in the browser: trees and datasets are not uploaded anywhere.

## Documentation

The documentation is a [Sphinx](https://www.sphinx-doc.org) site in `docs/`, written in Markdown (MyST), in English with a Simplified Chinese translation. To build it:

```bash
python -m venv docs/.venv
docs/.venv/Scripts/pip install -r docs/requirements.txt   # bin/pip on macOS and Linux
docs/.venv/Scripts/python docs/build.py
```

Then open `docs/_build/html/index.html` (Chinese: `docs/_build/html/zh_CN/`). GitHub Pages publishes it under `/docs/` (see above). How to update translations is in `docs/README.md`.

## Project layout

```
src/
  main.jsx              Entry point
  app/                  The application: App.jsx wires hooks and provides AppContext
    hooks/              App logic by job (editor store, files, datasets, styles, ...)
    layout/             Toolbar, sidebar, workspace, status bar, panel host
    dialogs/            App dialogs (close confirmation, prune, TOML editor, about, ...)
  ui/canvas/            Tree canvas: TreeCanvas.jsx, its hooks/ and overlays/
  ui/inspector/         Right-side panel: sections, dataset editor, legends
  ui/dialogs/           Node style dialog and its forms
  render/scene/         Drawing the tree scene with paper.js, by element and dataset type
  render/               Symbols, rasterising for PNG/JPG export
  layout/               Circular and unrooted layout geometry
  model/                Tree helpers, styles, settings, legends, node matching, types
  io/                   Reading and writing trees and projects
  datasets/             Dataset parsing, matching, editing and track geometry
  state/                Undo history, editor state helpers, preferences
  rerooting.js          Midpoint, MinVAR and MAD rerooting
  pruning.js            Treemmer pruning
  i18n.jsx              Language switching; translations live in translations.tsv
src-tauri/              Rust side of the desktop app (file reading and writing)
tests/                  Unit tests
docs/                   Documentation (Sphinx) and file format specs
examples/datasets/      Example dataset files
```

## Dataset files

Datasets are TOML files with config sections and a `data` table:

```toml
[heatmap.config.general]
name = "Relative abundance (%)"

[heatmap.data]
sep = "\t"
data = """
id	Sample_A	Sample_B
Seamount-1	0	0.0298
# lines starting with # are ignored
ASW-3	0	0.0147
"""
```

- The first line of the table that does not start with `#` is the header. It must have an `id` column (any case: `id`, `ID`, `Id`).
- Every line starting with `#` is ignored.
- See `examples/datasets/` for every dataset type, and `docs/formats/dataset.md` for every column and setting.

Projects saved by older versions, where the header was written as `#id ...`, are upgraded automatically when opened.

## Project files

A Biloba project (`.toml`) keeps every tree of a file with its collapses, styles, ranges and clade names, plus view settings, datasets, legends and notes. Nodes are saved by tip names, so a project still fits its trees if they are re-written in another order. See `docs/formats/project.md`. Projects from earlier versions are opened and upgraded.

## License

GNU Affero General Public License v3.0, see `LICENSE.txt`.
