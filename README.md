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
- Can be operated by AI assistants such as Claude Code through MCP, in the running app or without it (see below).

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
| `npm run mcp` | Start the offline MCP server (stdio) for AI assistants |

## AI assistants (MCP)

Biloba offers its operations to AI assistants (Claude Code, Claude Desktop and other [MCP](https://modelcontextprotocol.io) clients): opening trees, finding nodes, rerooting and pruning, styling nodes and clades, colored ranges and strips, datasets, legends, view settings, screenshots, image export and saving projects. There are 32 tools in all.

- **Live, in the desktop app**: Preferences → **AI connection** → switch on **Allow AI connections**. The app then listens on `http://127.0.0.1:52718/mcp` (only on this computer, with a token), and the dialog shows the command to register it, for example:

  ```bash
  claude mcp add --transport http biloba http://127.0.0.1:52718/mcp --header "Authorization: Bearer <token>"
  ```

  You see every change the assistant makes, and Ctrl+Z undoes it.
- **Offline, without the app**: `npm run mcp` starts a stdio server from this source folder, for example `claude mcp add biloba -- node /path/to/Biloba/mcp/server.js`. It keeps its trees in memory until they are saved. For screenshots and image export it draws with the app's own code in a headless Edge, Chrome or Chromium already installed on the computer.

The tools, the ways to name nodes, the security rules and the code are described in `docs/development/mcp.md`.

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
- Files can still be dragged onto the window. GitHub storage and the AI connection need the desktop app.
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
  automation/           Commands and MCP tool definitions for AI assistants
  i18n.jsx              Language switching; translations live in translations.tsv
src-tauri/              Rust side of the desktop app (files, GitHub storage, MCP endpoint)
mcp/                    Offline MCP server and its headless renderer
tests/                  Unit tests
docs/                   Documentation (Sphinx) and file format specs
examples/datasets/      Example dataset files
```

## Dataset files

A dataset adds information to a tree: label styles, node symbols, branch styles, colored ranges, colored strips, heatmaps, bar charts, binary traits or sequence alignments. Dataset files are TOML; each dataset is one `[[dataset.<type>]]` table with its name, its settings, the column separator and the data table:

```toml
[[dataset.heatmap]]
name = "Relative abundance (%)"
color_min = "#fce74e"
color_max = "#430351"
sep = "\t"
data = """
id	Sample_A	Sample_B
Seamount-1	0	0.0298
# lines starting with # are ignored
ASW-3	0	0.0147
"""
```

- The first line of the table that does not start with `#` is the header. It must have an `id` column (any case: `id`, `ID`, `Id`).
- An `id` is a tip name, `TipA|TipB` for the clade the two tips span, or a tip name pattern such as `CONTAINS==GCA` or `REGEX==^GC[AF]_`.
- `sep` is `"\t"` (tab), `","`, `";"` or `'\s'` (any run of spaces and tabs, the default).
- One file may hold several datasets, one table after the other.
- See `examples/datasets/` for every type, and `docs/formats/dataset.md` for every column and setting. The same is explained in the app under Preferences → Dataset guide.

## Project files

A Biloba project (`.toml`) keeps all trees of a file with everything done to them: clade names (as internal node names in each tree's Newick), collapsed and rotated nodes, datasets, legends, view settings and notes. Every style is a dataset: the node dialogs on the canvas write into the `Manual …` datasets. Nodes are saved by tip names, so a project still fits its trees if they are re-written in another order. See `docs/formats/project.md`.

## License

GNU Affero General Public License v3.0, see `LICENSE.txt`.
