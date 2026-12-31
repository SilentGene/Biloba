# Connecting AI assistants (MCP)

Biloba can be operated by an AI assistant such as Claude Code, Claude Desktop, Codex, or Gemini through the [Model Context Protocol](https://modelcontextprotocol.io) (MCP). The assistant gets the same operations as the app: open trees, find nodes, reroot and prune, style nodes, add colored ranges, strips, datasets and legends, change view settings, take a screenshot, export images and save projects.

There are two ways to connect:

| | Live connection | Standalone server |
|---|---|---|
| What it operates | The running desktop app: you see every change | Its own copy in memory, without a window |
| How it starts | Preferences → **AI connection** in the desktop app | `npm run mcp` in the Biloba source folder |
| Transport | HTTP on `127.0.0.1` (MCP Streamable HTTP) | stdio |
| Undo | Ctrl+Z in the app, or the `undo` tool | The `undo` tool |
| Changes on disk | Only through `save` and `export_image` | The same; save before the server stops |

Both offer the same 34 tools and the same resources.

## Live connection

1. In the desktop app, open **Preferences** (the gear at the bottom left) → **AI connection**.
2. Switch on **Allow AI connections**. The dialog shows the address, by default `http://127.0.0.1:52718/mcp`, and a token.
3. Register Biloba with the assistant. For Claude Code, click **Copy** beside the command the dialog shows and run it in a terminal:

   ```powershell
   claude mcp add --scope user --transport http biloba http://127.0.0.1:52718/mcp --header "Authorization: Bearer <token>"
   ```

   `--scope user` registers Biloba for every folder you open Claude Code in, not only the current one. Claude Code loads it when a session starts, so start a new session afterwards. After **New token**, remove the old registration with `claude mcp remove biloba --scope user` and run the new command.

   For other clients that connect to MCP servers over HTTP, the dialog shows a configuration to copy:

   ```json
   {
     "mcpServers": {
       "biloba": {
         "type": "http",
         "url": "http://127.0.0.1:52718/mcp",
         "headers": { "Authorization": "Bearer <token>" }
       }
     }
   }
   ```

   Clients that can only start a program and talk to it over stdio can use the [standalone server](#standalone-server) instead.

The connection stays on while the app runs and is switched on again at the next start. Every change the assistant makes appears at once, the status bar shows which tool made it (for example "AI connection: style_nodes"), and each tool call is one undo step: Ctrl+Z undoes it like your own edits.

### Security

- The app listens only on `127.0.0.1`, so other computers cannot connect.
- Every request must carry the token (`Authorization: Bearer …`). **New token** in the dialog makes a new one; clients set up with the old token can no longer connect.
- Requests from web pages are refused (any request with an `Origin` header, and any `Host` other than `127.0.0.1` or `localhost`), so a website open in your browser cannot reach the app.
- Files are read and written only at absolute paths, and only file types the app writes itself (trees, projects, datasets, SVG, PNG, JPG, PDF).
- The port can be changed in the dialog if 52718 is taken.

## Standalone server

The standalone server runs without the app window. It needs the Biloba source folder with its packages installed (`npm install`):

```powershell
npm run mcp
```

Usually the assistant starts it. For Claude Code:

```powershell
claude mcp add --scope user biloba -- node D:/Biloba/mcp/server.js
```

For Claude Desktop and other clients that start servers themselves, add to their configuration (with the path to your copy of Biloba):

```json
{
  "mcpServers": {
    "biloba": { "command": "node", "args": ["D:/Biloba/mcp/server.js"] }
  }
}
```

The server keeps its trees in memory for as long as it runs. Ask the assistant to save a project (`.toml`) before it stops; you can open that project in the app later.

`screenshot` and `export_image` draw with the app's own code: the server opens the app page in a hidden (headless) Microsoft Edge, Google Chrome or Chromium that is already installed on the computer, so the images look exactly as in the app. The first image takes a few seconds; later ones are quick. The browser closes after five idle minutes and when the server stops. To use a particular browser, set `BILOBA_BROWSER` to the path of its program. Without a Chromium-based browser, every other tool still works.

## What the assistant can do

**Reading**

| Tool | What it does |
|---|---|
| `get_session` | Open files and trees, the active file's datasets (with ids that match no node), legends, collapsed and rotated nodes, notes, and whether the active tree is shown as a time tree (its root age, unit and age intervals) |
| `get_tree` | A tree as a summary, an indented outline with a ref for every node (and its age in a time tree), a list of leaves, or Newick; paged for large trees |
| `find_nodes` | Nodes by name, pattern, kind or support value |
| `get_dataset` | A dataset's full text and the ids that match no node |
| `get_style_rules`, `get_view_settings` | The style rules and all view settings |
| `screenshot` | A PNG image of the drawing, so the assistant can check its work |

**Files**

| Tool | What it does |
|---|---|
| `open_file` | Open a tree file or project by absolute path |
| `new_tree` | Open a tree from Newick text |
| `open_clade` | Open a clade of the active tree as a new file with the datasets and styles; the original stays as it is |
| `select_tree` | Make another open tree the active one |
| `save` | Save as a project (`.toml`), Nexus with the project embedded, Newick or Nexus |
| `export_image` | Export the drawing as SVG, PNG, JPG or PDF (PNG and JPG are 3000 px wide at 300 dpi unless a width is given) |

**Editing** (each call is one undo step)

| Tool | What it does |
|---|---|
| `reroot` | Midpoint, MinVAR or MAD rerooting, or rerooting at a node |
| `prune` | Remove a clade, or reduce the tree with Treemmer |
| `style_nodes` | Label, symbol and branch styles of nodes or whole clades, as the node dialogs on the canvas set them |
| `set_clade_name` | Name a clade and set how the name and the collapsed triangle look |
| `collapse`, `rotate` | Collapse or expand clades; swap the order of children |
| `add_colored_range`, `add_colored_strip` | A colored box behind a clade, or a strip beside it |
| `replace_tip_labels` | Find and replace in the shown leaf labels (the tree keeps the original names) |
| `set_style_rules` | Styles for every leaf whose name matches a pattern |
| `add_dataset`, `update_dataset`, `remove_dataset` | Datasets of any type, from TOML text or a file; rename, change settings, add or change rows, show or hide |
| `add_geological_timescale` | The geological time scale (ICS) for a time tree's ages, as a timescale dataset |
| `add_legend`, `update_legend`, `remove_legend` | Legends, written by hand or inferred from a dataset |
| `set_view_settings` | Layout, label sizes, colors and the other view settings |
| `set_notes` | Write or add to the project's notes, and show them on the canvas or not |
| `undo`, `redo` | Undo or redo edits of the active file |
| `run_commands` | Several tools in one call and one undo step; if one fails, nothing changes |

Every edit applies to the active tree's file. Styles, ranges and strips are stored as datasets, as when you make them by hand, so they appear in the inspector and are saved with the project.

### Naming nodes

Tools that take nodes accept the same forms as dataset ids (see [Dataset files](../formats/dataset/index.md)):

- a leaf name: `Escherichia_coli`;
- two leaves, for their closest common ancestor: `"A|B"` or `["A", "B"]`;
- a clade name;
- a leaf name pattern, such as `CONTAINS==GCA` or `REGEX==^Seq[0-9]+$` (every matching leaf);
- an internal id such as `n-12`, as a last resort. `get_tree` with the outline format shows a ref for every node that the assistant can use.

Rerooting and pruning renumber the internal ids. Dataset rows that name nodes by such an id are rewritten to fit the new tree, and the reply says which ones were rewritten (`dataset_ids: "abort"` refuses the change instead).

### Resources

The servers also offer documents the assistant can read when it needs them:

| Resource | Content |
|---|---|
| `biloba://docs/dataset-format` | The dataset file format |
| `biloba://docs/project-format` | The project file format |
| `biloba://docs/time-trees` | Time trees: node ages, node bars, the time axis and the geological time scale |
| `biloba://schema/view-settings` | Every view setting with its type and allowed values |
| `biloba://examples/datasets/<file>.toml` | The example datasets of `examples/datasets/` |

### Examples

Things to ask the assistant once Biloba is connected:

- "Open `D:/data/16S.nwk`, reroot it with MAD and collapse every clade with support below 50."
- "Color the branches of the clade of `Bacillus_subtilis` and `Bacillus_cereus` red and label it *Bacillus*."
- "Add a heatmap from `D:/data/abundance.tsv`, show a legend for it, and take a screenshot."
- "Make the leaves whose names start with `GCA_` bold and blue, then save the project to `D:/data/16S.toml` and export a PDF next to it."

## For developers

| File | What it holds |
|---|---|
| `src/automation/commands.js` | The commands: each reads the editor state and returns the new state and a result |
| `src/automation/targets.js` | Resolving node, tree, dataset and legend names |
| `src/automation/session.js` | Running commands on an editor state with its undo history; `run_commands` |
| `src/automation/tools.js` | The MCP tool definitions (names, descriptions, JSON schemas) |
| `src/automation/imageCommands.js` | `screenshot` and `export_image`, for any host that can draw |
| `src/automation/mcpProtocol.js` | JSON-RPC handling for the live connection |
| `src/app/hooks/useAutomationBridge.js` | The live connection's page side; also the render mode the standalone server uses |
| `src/app/dialogs/McpDialog.jsx` | The AI connection dialog |
| `src-tauri/src/mcp.rs` | The HTTP endpoint: address, `Host`/`Origin` and token checks; hands messages to the page |
| `mcp/server.js` | The standalone server (MCP SDK, stdio): resources, progress |
| `mcp/standaloneSession.js` | A session without the app: file access and images, for the standalone server and the [command line](cli.md) |
| `mcp/renderer.js`, `mcp/pageServer.js` | Drawing without the app: the app page is served on this computer and opened in a headless browser |

The commands work on the editor state the app uses, with the same reducers and helpers as the app's own hooks, so the assistant's edits follow the same rules as the user's: datasets are matched live, nodes are saved by leaf names, and the undo history is the app's.

To add a tool: add a command to `commands.js` (kind `read`, `file` or `edit`), its definition to `tools.js`, and a test to `tests/automation.test.js`; both servers pick it up. `tests/mcpProtocol.test.js` covers the protocol and `tests/imageCommands.test.js` the image tools. The test that draws with a real browser runs only when asked:

```powershell
$env:BILOBA_RENDER_TEST = "1"; npm test
```
