<p align="center">
  <img src="public/logo-360px.png" alt="Biloba logo" width="140">
</p>

<h1 align="center">Biloba</h1>

<p align="center">
  <a href="README.md"><b>English</b></a> ·
  <a href="README.zh-CN.md">中文</a> ·
  <a href="https://silentgene.github.io/Biloba/">Home page</a> ·
  <a href="https://silentgene.github.io/Biloba/docs/">Documentation</a> ·
  <a href="https://silentgene.github.io/Biloba/app/">Web version</a> ·
  <a href="https://github.com/SilentGene/Biloba/issues">Feedback</a>
</p>

<p align="center">
  <b>View, annotate and export phylogenetic trees on Windows, macOS, Linux or in your browser, with a built-in MCP server for AI assistants.</b>
</p>

<p align="center">
  <a href="https://github.com/SilentGene/Biloba/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SilentGene/Biloba/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://silentgene.github.io/Biloba/docs/"><img alt="Documentation" src="https://img.shields.io/badge/docs-online-2f6f9f"></a>
  <a href="#-features"><img alt="Platforms: Windows, macOS, Linux, Web" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-4c7a34"></a>
  <a href="#-ai-assistants-mcp"><img alt="MCP server built in" src="https://img.shields.io/badge/MCP-built--in-6b4fbb"></a>
  <a href="https://silentgene.github.io/Biloba/app/"><img alt="Try it in your browser" src="https://img.shields.io/badge/try%20it-in%20your%20browser-336633"></a>
  <a href="https://tauri.app"><img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24c8db?logo=tauri&logoColor=white"></a>
  <a href="https://react.dev"><img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black"></a>
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-5fa04e?logo=nodedotjs&logoColor=white">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue"></a>
</p>

https://github.com/user-attachments/assets/8f42c582-1378-4acd-80fa-a1d994c06c1c

- **Runs everywhere**: a desktop app for Windows, macOS and Linux, and the same app in a web browser.
- **Your data stays yours**: trees and datasets are handled on your own computer, never on a server; they leave it only when you save them to your GitHub.
- **Keeps your work in GitHub if you like**: open and save trees and projects in your own (private) GitHub repository, with every save a commit.
- **Shows a tree many ways**: several layouts, and annotation with styles, clade names, colored ranges, heatmaps, bar charts, alignments and more.
- **Lets AI do the clicking**: a built-in MCP server lets assistants such as Claude and Codex open, annotate, check and export trees for you, while you watch and undo.

## ⬇️ Download

Installers for Windows, macOS and Linux are on the [Releases page](https://github.com/SilentGene/Biloba/releases/latest). No installation needed for the web version: it runs in your browser, and your files stay on your computer.

<p align="center">
  <a href="https://github.com/SilentGene/Biloba/releases/latest"><img alt="Download the desktop app" src="https://img.shields.io/badge/%E2%AC%87%20Download-desktop%20app-4c7a34?style=for-the-badge"></a>
  <a href="https://silentgene.github.io/Biloba/app/"><img alt="Open the web version" src="https://img.shields.io/badge/%F0%9F%8C%90%20Open-web%20version-2f6f9f?style=for-the-badge"></a>
</p>

## 🌳 Example trees

Click a tree to open it in the web version, with every dataset, legend and setting ready to explore and change. In the desktop app, they are in the Library, in the Examples collection.

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/showcase.toml"><img src="docs/_static/examples/showcase.jpg" alt="GTDB bacterial tree" width="400"></a><br>
      <b>GTDB bacterial tree</b><br>
      <sub>396 species in a circular layout, with genus ranges, genome quality symbols, heatmaps, genome size bars and binary traits.</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/showcase.toml"><img alt="Open in the web version" src="https://img.shields.io/badge/%E2%96%B6%20Open-web%20version-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/showcase.toml"><code>showcase.toml</code></a>
    </td>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/bacteria_timetree.toml"><img src="docs/_static/examples/bacteria_timetree.jpg" alt="Dated tree of Bacteria" width="400"></a><br>
      <b>Dated tree of Bacteria</b><br>
      <sub>A time tree on the geological time scale, with node age intervals, branches colored by lifestyle and the Great Oxidation Event. Adapted from <a href="https://doi.org/10.1126/science.adp1853">Davín et al. 2025</a> (<a href="https://doi.org/10.6084/m9.figshare.23899299">data</a>, CC BY 4.0).</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/bacteria_timetree.toml"><img alt="Open in the web version" src="https://img.shields.io/badge/%E2%96%B6%20Open-web%20version-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/bacteria_timetree.toml"><code>bacteria_timetree.toml</code></a>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/HgcA_MSA.toml"><img src="docs/_static/examples/HgcA_MSA.jpg" alt="HgcA gene tree with alignment" width="400"></a><br>
      <b>HgcA gene tree with alignment</b><br>
      <sub>HgcA sequences from sediment metagenomes, colored by phylum, beside the aligned core motif with its consensus and conservation.</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/HgcA_MSA.toml"><img alt="Open in the web version" src="https://img.shields.io/badge/%E2%96%B6%20Open-web%20version-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/HgcA_MSA.toml"><code>HgcA_MSA.toml</code></a>
    </td>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/methanogen_MAGs.toml"><img src="docs/_static/examples/methanogen_MAGs.jpg" alt="Methanogen genomes and their metabolism" width="400"></a><br>
      <b>Methanogen genomes and their metabolism</b><br>
      <sub>Methanogen MAGs grouped by clade, beside the marker genes of each methanogenesis pathway.</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/methanogen_MAGs.toml"><img alt="Open in the web version" src="https://img.shields.io/badge/%E2%96%B6%20Open-web%20version-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/methanogen_MAGs.toml"><code>methanogen_MAGs.toml</code></a>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="2">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/nif_gene_clusters.toml"><img src="docs/_static/examples/nif_gene_clusters.jpg" alt="Nitrogen fixation gene clusters across Bacteria" width="800"></a><br>
      <b>Nitrogen fixation gene clusters across Bacteria</b><br>
      <sub>The gene clusters around <i>nifH</i> in 50 bacterial genomes, lined up by that gene, beside taxonomy, genome completeness and GC content.</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/nif_gene_clusters.toml"><img alt="Open in the web version" src="https://img.shields.io/badge/%E2%96%B6%20Open-web%20version-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/nif_gene_clusters.toml"><code>nif_gene_clusters.toml</code></a>
    </td>
  </tr>
</table>

## 📸 Screenshots

<p align="center">
  <a href="docs/_static/screenshots/main-window.jpg"><img src="docs/_static/screenshots/main-window.jpg" alt="Everything in one window" width="100%"></a>
</p>
<p align="center"><b>Everything in one window</b><br><sub>Datasets, legends and notes on the left, the tree in the middle, and its settings on the right.</sub></p>

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/time-tree.jpg"><img src="docs/_static/screenshots/time-tree.jpg" alt="More room for the tree" width="400"></a><br>
      <b>More room for the tree</b><br>
      <sub>Fold both side panels away; several files stay open in tabs.</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/start-page.jpg"><img src="docs/_static/screenshots/start-page.jpg" alt="Start page" width="400"></a><br>
      <b>Start page</b><br>
      <sub>Import a tree, open a project, or go on with a recent file.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-settings.jpg"><img src="docs/_static/screenshots/dataset-settings.jpg" alt="Dataset settings and table" width="400"></a><br>
      <b>Dataset settings and table</b><br>
      <sub>Change how a dataset looks and edit its rows like a spreadsheet; the tree follows at once.</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-toml.jpg"><img src="docs/_static/screenshots/dataset-toml.jpg" alt="Datasets are plain text" width="400"></a><br>
      <b>Datasets are plain text</b><br>
      <sub>Every dataset can also be edited directly as TOML.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/library.jpg"><img src="docs/_static/screenshots/library.jpg" alt="Library" width="400"></a><br>
      <b>Library</b><br>
      <sub>Find recent files, sort your trees into collections, and see which datasets each one holds.</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-guide.jpg"><img src="docs/_static/screenshots/dataset-guide.jpg" alt="Built-in dataset guide" width="400"></a><br>
      <b>Built-in dataset guide</b><br>
      <sub>What each dataset type does and how to write it, explained in the app.</sub>
    </td>
  </tr>
</table>

## ✨ Features

- **Tree formats**: Newick, Nexus, phyloXML, NeXML and phyJSON; several trees per file, each in its own tab.
- **Layouts**: rectangular, circular and unrooted.
- **Tree editing**: collapse, rotate, prune (Treemmer) and reroot (by hand, or midpoint, MinVAR or MAD), with full undo.
- **Node styling**: label, symbol and branch styles for single nodes or whole clades, clade names, and style rules by leaf name pattern.
- **Time trees**: dated trees from BEAST, MCMCTree and others are recognised; node ages and age intervals as labels, node bars for the uncertainty, a time axis with grid, and the geological time scale (ICS) in one click (see [Time trees](https://silentgene.github.io/Biloba/docs/formats/dataset/time-trees.html)).
- **Datasets**: many types, from label styles to heatmaps and sequence alignments (see [Supported datasets](#-supported-datasets)). They follow the tree through rerooting and pruning.
- **Legends and scale bar**: written by hand or inferred from a dataset, placed anywhere on the canvas.
- **Large trees**: trees with tens of thousands of leaves; rerooting and pruning run in the background with progress and cancel.
- **Export**: SVG, PNG, JPG and PDF.
- **Projects**: everything in one readable `.toml` file (or Nexus with the project embedded), with nodes saved by leaf names.
- **GitHub storage**: sign in once, then open and save files in your own repositories; Ctrl+S commits (desktop app).
- **AI assistants (MCP)**: dozens of tools for Claude, Codex, Gemini and other MCP clients, live in the running app or as a standalone server (see [below](#-ai-assistants-mcp)).
- **Desktop and web**: Windows, macOS and Linux desktop app built with Tauri, plus a web version on GitHub Pages; both do all the work on your own computer.
- **Languages**: English, Chinese (simplified and traditional), Japanese, Korean, Spanish, French and German.

## 📁 Project files

Biloba reads the usual tree formats (Newick, Nexus, phyloXML, NeXML, phyJSON) and saves trees as Newick or Nexus. To keep **everything** about a tree, though, save it as a Biloba project: a plain-text **TOML** file.

A project is built from ready-made blocks, like building bricks: `[trees]` holds the trees, `[view]` how they are drawn, and each `[[dataset.<type>]]` one dataset; there are also blocks for collapsed and rotated nodes, legends and notes. Save your figure as a project, open the file again later, and it comes back exactly as you left it. A minimal project:

```toml
# Biloba project file

[trees]
tree_1 = '((A:0.1,B:0.2):0.3,(C:0.15,D:0.25):0.1);'

[view]
layout = "radial"

[[dataset.heatmap]]
name = "Completeness (%)"
sep = "\t"
data = """
id	Completeness
A	99.98
B	69.79
C	94.82
D	87.21
"""
```

Nodes are saved by leaf names, never by internal ids, so a project still fits its trees if they are re-written in another order. Every block and setting is described in [Project files](https://silentgene.github.io/Biloba/docs/formats/project.html).

## 🧬 Supported datasets

A dataset adds information to the tree. Click a type for its columns and settings.

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/leaf-label.html"><img src="docs/_static/datasets/leaf_label.svg" alt="Leaf label dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/leaf-label.html"><b>Leaf labels</b></a> <code>leaf_label</code><br>
      <sub>Color, background, size, bold or italic leaf labels, or replace their text.</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/node.html"><img src="docs/_static/datasets/node.svg" alt="Node symbol dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/node.html"><b>Node symbols</b></a> <code>node</code><br>
      <sub>Symbols on leaves or internal nodes, e.g. to mark key genomes or well-supported clades.</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/branch.html"><img src="docs/_static/datasets/branch.svg" alt="Branch style dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/branch.html"><b>Branch styles</b></a> <code>branch</code><br>
      <sub>Color, dash or thicken branches to mark a lineage; also the look of collapsed clades.</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/colored-range.html"><img src="docs/_static/datasets/colored_range.svg" alt="Colored range dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/colored-range.html"><b>Colored ranges</b></a> <code>colored_range</code><br>
      <sub>Shade the area behind a clade and name it, to show orders, families or other groups.</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/colored-strip.html"><img src="docs/_static/datasets/colored_strip.svg" alt="Colored strip dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/colored-strip.html"><b>Colored strips</b></a> <code>colored_strip</code><br>
      <sub>A strip, line or bracket beside the labels marking groups of leaves, with optional text.</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/heatmap.html"><img src="docs/_static/datasets/heatmap.svg" alt="Heatmap dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/heatmap.html"><b>Heatmaps</b></a> <code>heatmap</code><br>
      <sub>A grid of cells beside the leaves, one column per sample or variable, colored by value.</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/bar.html"><img src="docs/_static/datasets/bar.svg" alt="Bar chart dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/bar.html"><b>Bar charts</b></a> <code>bar</code><br>
      <sub>Bars beside the leaves for values such as genome size or quality, single or stacked.</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/binary.html"><img src="docs/_static/datasets/binary.svg" alt="Binary trait dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/binary.html"><b>Binary traits</b></a> <code>binary</code><br>
      <sub>One symbol per trait: filled when present, outlined when absent. Good for genes or traits.</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/msa.html"><img src="docs/_static/datasets/MSA.svg" alt="Sequence alignment dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/msa.html"><b>Sequence alignments</b></a> <code>MSA</code><br>
      <sub>An alignment beside the leaves, colored by residue, with consensus and conservation.</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/timescale.html"><img src="docs/_static/datasets/timescale.svg" alt="Timescale dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/timescale.html"><b>Timescales</b></a> <code>timescale</code><br>
      <sub>Named intervals of time, such as geological periods, as colored bands along the time axis of a time tree.</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/gene-order.html"><img src="docs/_static/datasets/gene_order.svg" alt="Gene order dataset" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/formats/dataset/gene-order.html"><b>Gene order</b></a> <code>gene_order</code><br>
      <sub>Each leaf's gene cluster as a row of arrows, lined up by a gene of your choice.</sub>
    </td>
    <td></td>
  </tr>
</table>

Dataset files are plain TOML. Each dataset is one `[[dataset.<type>]]` table with its name, its settings, the column separator and the data table; one file may hold several:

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

Rows name leaves by `id`: a leaf name, `LeafA|LeafB` for the clade the two leaves span, or a pattern such as `CONTAINS==GCA`. `examples/datasets/` has an example of every type, and the app explains them all under Preferences → Dataset guide.

## 🤖 AI assistants (MCP)

Biloba offers its operations to AI assistants (Claude Code, Claude Desktop and other [MCP](https://modelcontextprotocol.io) clients): opening trees, finding nodes, rerooting and pruning, styling nodes and clades, colored ranges and strips, datasets, legends, view settings, screenshots, image export and saving projects.

- **Live, in the desktop app**: Preferences → **AI connection** → switch on **Allow AI connections**. The app then listens on `http://127.0.0.1:52718/mcp` (only on this computer, with a token), and the dialog shows the command to register it, for example:

  ```bash
  claude mcp add --scope user --transport http biloba http://127.0.0.1:52718/mcp --header "Authorization: Bearer <token>"
  ```

  You see every change the assistant makes, and Ctrl+Z undoes it.
- **Standalone, without the app**: `npm run mcp` starts a stdio server from this source folder, for example `claude mcp add --scope user biloba -- node /path/to/Biloba/mcp/server.js`. It keeps its trees in memory until they are saved. For screenshots and image export it draws with the app's own code in a headless Edge, Chrome or Chromium already installed on the computer.

### 💬 Things to ask

Once connected, open a tree in Biloba and tell the assistant what you want in plain words:

- **Reroot the tree**

  > Use the Biloba MCP to reroot the tree I have open at its midpoint.

- **Turn a table into a heatmap**

  > Use the Biloba MCP to add this table of genome completeness to the open tree as a heatmap dataset.

- **Design a figure for publication**

  > I want to publish this tree. Here are all the metadata tables I have for it. Use the Biloba MCP and decide how best to present the tree with the different kinds of datasets.

The tools, the ways to name nodes and the security rules are described in [Connecting AI assistants](https://silentgene.github.io/Biloba/docs/development/mcp.html).

## 📖 Documentation

**[Read the documentation](https://silentgene.github.io/Biloba/docs/)**. It covers:

- [Time trees](https://silentgene.github.io/Biloba/docs/formats/dataset/time-trees.html): node ages, node bars, the time axis and the geological time scale.
- [Dataset files](https://silentgene.github.io/Biloba/docs/formats/dataset/index.html): every dataset type, column and setting.
- [Project files](https://silentgene.github.io/Biloba/docs/formats/project.html): what a project keeps and how it is written.
- [Connecting AI assistants (MCP)](https://silentgene.github.io/Biloba/docs/development/mcp.html): the live connection, the standalone server and all tools.
- [Command line and HPC](https://silentgene.github.io/Biloba/docs/development/cli.html): drawing trees from scripts and on clusters, without the app window.
- [Storing projects in GitHub](https://silentgene.github.io/Biloba/docs/development/github-storage.html): signing in and saving to your own repository.

## 🌐 Web version

The same app runs in a plain browser at **[silentgene.github.io/Biloba/app](https://silentgene.github.io/Biloba/app/)**, with these differences:

- Files are opened and saved through the browser. In Chrome and Edge, Ctrl+S writes back to a file you opened or saved before; in other browsers saving downloads a copy.
- Files can still be dragged onto the window. GitHub storage and the AI connection need the desktop app.
- Everything still runs locally in the browser: trees and datasets are not uploaded anywhere.

The workflow `.github/workflows/pages.yml` builds the [website](https://silentgene.github.io/Biloba/) (`site/`), the web version (in `app/`) and the documentation (in `docs/`) and deploys them to GitHub Pages on every push to `main`; `npm run build:pages` builds the first two locally. To turn it on in a fork, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

## 🛠️ Development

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
| `npm run build:pages` | Build the website: the home page in `dist/`, the web version in `dist/app/` |
| `npm run tauri:build` | Build installable desktop packages |
| `npm run mcp` | Start the standalone MCP server (stdio) for AI assistants |
| `node cli/biloba.js --help` | Draw trees from the command line |

## 🍃 Why "Biloba"?

The name Biloba (/baɪˈloʊbə/, "bye-LOH-buh") comes from *Ginkgo biloba*, the scientific name of the ginkgo tree. The ginkgo originated in China and is one of the oldest tree species on Earth: its lineage can be traced back hundreds of millions of years, and it is often called a "living fossil". An old tree with a long family history seemed a fitting name for a tool that draws trees of life.

## 📜 License

GNU Affero General Public License v3.0, see [`LICENSE`](LICENSE).

## 🍎 Notes on installation on macOS

The macOS app is not signed yet, so Gatekeeper may say that Biloba "is damaged" or "cannot be opened". As a workaround, move `Biloba.app` to the Applications folder, then allow it by running this command in the Terminal from that folder:

```bash
cd /Applications
xattr -dr com.apple.quarantine Biloba.app
```

After that, Biloba opens normally.

...🧙‍♂️🧬

heyu.lin🌀qut.edu.au
