// The MCP tools (name, description, JSON Schema of the arguments) for the automation commands
// (./commands.js) and the session's undo, redo and run_commands (./session.js). Shared by the
// standalone server (mcp/server.js) and, later, the app's own MCP endpoint.

const node = {
  description: "A node: a tip name; \"first tip|last tip\" or [\"first tip\", \"last tip\"] for the clade the two tips span; a clade name; or an internal id such as \"n-12\" (from get_tree / find_nodes).",
  anyOf: [
    { type: "string" },
    { type: "array", items: { type: "string" }, minItems: 1, maxItems: 2 }
  ]
};

const nodeList = {
  description: "Nodes, as for node; in this list a clade of two tips is \"first|last\" or a nested pair. A tip name pattern such as CONTAINS==GCA, STARTS_WITH==, ENDS_WITH==, EQUALS==, NOT_CONTAINS== or REGEX== (add _I before == to ignore case) names every tip it matches.",
  type: "array",
  items: node
};

const tree = { type: "string", description: "A tree: its id or name from get_session, or its position (1, 2, …). Default: the active tree." };

const color = { type: "string", description: "A color: \"#rrggbb\" or a basic name (red, blue, green, …)." };

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });

const datasetIds = {
  type: "string",
  enum: ["remap", "abort"],
  description: "Datasets whose rows name nodes by internal id (\"n-12\") must be rewritten when the tree changes. remap (default): rewrite them and report it; abort: change nothing if any would be rewritten."
};

const object = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });

export const automationTools = [
  // Reading
  {
    name: "get_session",
    description: "What is open: files and their trees (the active one marked), the active file's datasets (with how many rows match no node), legends, collapsed/rotated node counts, view settings that differ from the defaults, the file's notes, the active tree's time_tree (whether it is shown as a time tree, its root age and unit, its age interval attributes, whether the geological time scale can be added), and whether undo/redo is possible. Start here.",
    inputSchema: object({})
  },
  {
    name: "get_tree",
    description: "A tree's content. format summary (default): tip/node counts, depth, support, clade names, example tips. outline: an indented tree, one node per line with its ref (use refs to name nodes in other tools), support, branch length, age and age interval (time trees) and [collapsed]/[rotated] marks. tips: the tip names. newick: the Newick text with clade names. Long output is paged with offset/limit (next_offset tells where to go on).",
    inputSchema: object({
      tree,
      format: { type: "string", enum: ["summary", "outline", "tips", "newick"] },
      node: { ...node, description: `Only the clade below this node. ${node.description}` },
      max_depth: { type: "integer", minimum: 0, description: "outline: levels shown below the start." },
      offset: { type: "integer", minimum: 0 },
      limit: { type: "integer", minimum: 1, description: "Lines (outline), names (tips) or characters (newick) per page." }
    })
  },
  {
    name: "find_nodes",
    description: "Find nodes by tip name or clade name (plain text: contains, ignoring case; or a pattern such as STARTS_WITH==GCA or REGEX==^Seq[0-9]+$), by kind and/or by support value range. Returns each node's ref for use in other tools.",
    inputSchema: object({
      tree,
      query: { type: "string" },
      kind: { type: "string", enum: ["tip", "internal", "any"] },
      support_min: { type: "number" },
      support_max: { type: "number" },
      limit: { type: "integer", minimum: 1, maximum: 1000 }
    })
  },
  {
    name: "get_dataset",
    description: "One dataset of the active file: its type, whether it is shown, ids that match no node, and its full text as a [[dataset.<type>]] TOML table (the format of the resource biloba://docs/dataset-format). Edit it with update_dataset.",
    inputSchema: object({
      dataset: { type: "string", description: "Dataset id or name (from get_session)." },
      rows_limit: { type: "integer", minimum: 10, description: "Rows shown at most (default 500)." }
    }, ["dataset"])
  },
  {
    name: "get_style_rules",
    description: "The style rules of the active file (tip name pattern → label style and symbol), as set_style_rules takes them.",
    inputSchema: object({})
  },
  {
    name: "get_view_settings",
    description: "All view settings of the active file (layout, label size, colors, …). The keys, types and allowed values are in the resource biloba://schema/view-settings.",
    inputSchema: object({})
  },

  // Files
  {
    name: "open_file",
    description: "Open a file by absolute path. A tree file (Newick, Nexus, phyloXML, NeXML, phyJSON) or a Biloba project (.toml, or Nexus with a BILOBA block) opens as a new file and becomes active; a Biloba dataset file adds its datasets to the active file.",
    inputSchema: object({
      path: { type: "string" },
      format: { type: "string", enum: ["auto", "newick", "nexus", "phyloxml", "nexml", "phyjson", "project", "dataset"] }
    }, ["path"])
  },
  {
    name: "new_tree",
    description: "Open a tree from Newick text as a new file (not saved yet; use save with a path).",
    inputSchema: object({ newick: { type: "string" }, name: { type: "string" } }, ["newick"])
  },
  {
    name: "open_clade",
    description: "Open the clade below a node of the active tree as a new file, which becomes active (not saved yet; use save with a path). It gets a copy of the file's view settings, datasets, styles and legends; the original file stays open and unchanged (go back to it with select_tree).",
    inputSchema: object({ node }, ["node"])
  },
  {
    name: "select_tree",
    description: "Make another open tree the active one (all edits apply to the active tree and its file).",
    inputSchema: object({ tree: { ...tree, description: "The tree's id, name or position." } }, ["tree"])
  },
  {
    name: "save",
    description: "Save the active file (all of its trees). as project (.toml) keeps everything: trees, datasets, styles, collapsed/rotated nodes, legends and view settings; nexus_project the same as Nexus with a BILOBA block; newick / nexus keep only the trees with clade names, rotations and new tip labels. Without path, saves to the file it was opened from when the format is the same. path must be absolute.",
    inputSchema: object({
      path: { type: "string" },
      as: { type: "string", enum: ["project", "nexus_project", "newick", "nexus"] }
    })
  },

  // Tree structure
  {
    name: "reroot",
    description: "Reroot the active tree, either by a method (midpoint; minvar: minimum root-to-tip variance; mad: minimal ancestor deviation) or at a node (the root goes on the branch above it). Styles that name nodes by tips follow the tree.",
    inputSchema: object({
      method: { type: "string", enum: ["midpoint", "minvar", "mad"] },
      at: node,
      dataset_ids: datasetIds
    })
  },
  {
    name: "prune",
    description: "Remove tips from the active tree: at removes the clade below a node; treemmer reduces the tree to a number of tips (tips) or to a share of its total branch length (keep_percent), dropping the most redundant tips first (which tip of the closest pair goes is random, so results vary; give seed to make a run repeatable).",
    inputSchema: object({
      at: node,
      treemmer: object({ tips: { type: "integer", minimum: 3 }, keep_percent: { type: "number", minimum: 1, maximum: 99 }, seed: { type: "integer" } }),
      dataset_ids: datasetIds
    })
  },

  // Nodes and styles
  {
    name: "style_nodes",
    description: "Style nodes as the node dialogs on the canvas do (written to the Manual leaf labels / Manual node symbols / Manual branch styles datasets). scope node: just these nodes (label styles: tips only); scope clade: each node and everything below it. Each style is a patch: only the given values change; null for a value removes it, null for label/symbol/branch removes that style.",
    inputSchema: object({
      targets: nodeList,
      scope: { type: "string", enum: ["node", "clade"] },
      label: nullable(object({
        color,
        background: color,
        bold: { type: "boolean" },
        italic: { type: "boolean" },
        size: { type: "number", description: "Font size in px." },
        text: { type: "string", description: "A new label for a tip (the tree keeps the original name). Text wrapped in <i>…</i> is drawn in italics, e.g. \"CdhD <i>Methanosarcina</i>\"." }
      })),
      symbol: nullable(object({
        shape: { type: "string", enum: ["circle", "triangle", "star", "rectangle"] },
        fill: color,
        border_color: color,
        border_width: { type: "number", minimum: 0 },
        size: { type: "number", minimum: 0 }
      })),
      branch: nullable(object({
        color,
        line_style: { type: "string", enum: ["solid", "dashed", "dotted"] },
        width: { type: "number", description: "A multiple of the tree's branch width." }
      }))
    }, ["targets"])
  },
  {
    name: "set_clade_name",
    description: "Name an internal node (the name is written into the tree; shown beside the clade when it is collapsed) and set how the name and the collapsed triangle look. An empty name removes it. Values not given stay as they are.",
    inputSchema: object({
      node,
      name: { type: "string" },
      font_size: { type: "number" },
      color,
      bold: { type: "boolean" },
      italic: { type: "boolean" },
      offset_x: { type: "number" },
      offset_y: { type: "number" },
      triangle_fill: color,
      triangle_border_color: color,
      triangle_border_width: { type: "number", minimum: 0 }
    }, ["node"])
  },
  {
    name: "collapse",
    description: "Collapse clades into triangles (collapsed: true, default) or expand them (collapsed: false).",
    inputSchema: object({ nodes: nodeList, collapsed: { type: "boolean" } }, ["nodes"])
  },
  {
    name: "rotate",
    description: "Swap the order of the children of internal nodes (calling it again turns it back).",
    inputSchema: object({ nodes: nodeList }, ["nodes"])
  },
  {
    name: "add_colored_range",
    description: "Add a colored range (a colored box behind a clade, with an optional label) to the Manual colored ranges dataset.",
    inputSchema: object({
      node,
      label: { type: "string" },
      color,
      scope: { type: "string", enum: ["label", "clade", "full"], description: "label: behind the tip labels; clade: from the clade's root; full: to the edge of everything drawn." },
      fill_opacity: { type: "number", minimum: 0, maximum: 1 },
      border_opacity: { type: "number", minimum: 0, maximum: 1 },
      border_width: { type: "number", minimum: 0 },
      show_border: { type: "boolean" },
      border_color: color,
      rounded_corner: { type: "boolean" },
      gradient: { type: "boolean", description: "Fade the fill from 10% of fill_opacity on the root side to fill_opacity on the tip side." },
      show_label: { type: "boolean" },
      rotate_label: { type: "boolean" },
      label_font_size: { type: "number" }
    }, ["node"])
  },
  {
    name: "add_colored_strip",
    description: "Add a colored strip (a box, line or bracket outside the tip labels, beside a clade or tip) to the Manual colored strips dataset.",
    inputSchema: object({
      node,
      label: { type: "string" },
      color,
      strip_style: { type: "string", enum: ["box", "line", "square bracket", "extended square bracket", "curly bracket"] },
      start_position: { type: "string", enum: ["outside", "middle"] },
      margin_left: { type: "number" },
      strip_width: { type: "number" },
      show_labels: { type: "boolean" },
      label_font_size: { type: "number" },
      label_color: color,
      label_position: { type: "string", enum: ["inside", "outside"] },
      label_rotation: { type: "number" }
    }, ["node"])
  },
  {
    name: "replace_tip_labels",
    description: "Find and replace text in the shown tip labels (all matches). The tree keeps the original names; the new labels go into the Manual leaf labels dataset. With regex, replace may use $1 etc.",
    inputSchema: object({ find: { type: "string" }, replace: { type: "string" }, regex: { type: "boolean" } }, ["find", "replace"])
  },
  {
    name: "set_style_rules",
    description: "Replace all style rules of the active file. Each rule: match (a tip name, or a pattern such as CONTAINS==Ref / REGEX_I==^gca) and the styles every matching tip gets. Later rules win over earlier ones; hand-made styles (style_nodes) win over rules; rules win over other datasets. An empty list removes all rules.",
    inputSchema: object({
      rules: {
        type: "array",
        items: object({
          match: { type: "string" },
          font_color: color,
          font_style: { type: "string", enum: ["Normal", "Bold", "Italic", "Bold-Italic"] },
          font_size: { type: "number" },
          background_color: color,
          node_shape: { type: "string", enum: ["circle", "triangle", "star", "rectangle"] },
          node_size: { type: "number" },
          node_fill: color,
          node_border_color: color,
          node_border_width: { type: "number" }
        }, ["match"])
      }
    }, ["rules"])
  },

  // Datasets and legends
  {
    name: "add_dataset",
    description: "Add datasets to the active file from TOML text or a dataset file: one or more [[dataset.<type>]] tables (types leaf_label, node, branch, colored_range, colored_strip, heatmap, bar, binary, gene_order, MSA, timescale). Read the resource biloba://docs/dataset-format for the format and biloba://examples/datasets/… for examples. Reports ids that match no node.",
    inputSchema: object({ toml: { type: "string" }, path: { type: "string" } })
  },
  {
    name: "update_dataset",
    description: "Change a dataset: toml replaces its whole text (same type); name renames it; settings sets settings (null removes one); set_rows adds rows or changes the given cells of rows with the same id ({ id, <column>: value }); remove_rows removes rows by id (a gene_order dataset has several rows per leaf: the rows given for a leaf replace all of its rows, and remove_rows removes all of them); shown switches it on/off; position moves it (1 = first; later datasets draw over earlier ones). Nothing changes if the result is not a valid dataset.",
    inputSchema: object({
      dataset: { type: "string", description: "Dataset id or name." },
      toml: { type: "string" },
      name: { type: "string" },
      settings: { type: "object" },
      set_rows: { type: "array", items: { type: "object" } },
      remove_rows: { type: "array", items: { type: "string" } },
      shown: { type: "boolean" },
      position: { type: "integer", minimum: 1 }
    }, ["dataset"])
  },
  {
    name: "remove_dataset",
    description: "Remove a dataset from the active file.",
    inputSchema: object({ dataset: { type: "string" } }, ["dataset"])
  },
  {
    name: "add_geological_timescale",
    description: "Time trees: add the geological time scale (ICS International Chronostratigraphic Chart) for the tree's age range as a timescale dataset, as the Time Tree section's Add as dataset does, and show the time axis it is drawn with. Needs ages before present in Ma (view settings timeUnit \"Ma\", timeDirection \"age\"; get_session's time_tree says whether it is available). Its look (position below/above/behind, row height, labels) is in the dataset's settings (update_dataset); the time grid is in the view settings. See the resource biloba://docs/time-trees.",
    inputSchema: object({
      ranks: { type: "array", items: { type: "string", enum: ["eon", "era", "period", "epoch", "age"] }, description: "Ranks, one row of bands each (default era and period)." }
    })
  },
  {
    name: "add_legend",
    description: "Add a legend: inferred from a dataset (from_dataset) or written by hand (title, entries). Other values as for update_legend.",
    inputSchema: object({
      from_dataset: { type: "string" },
      title: { type: "string" },
      show_title: { type: "boolean" },
      entries: { type: "array", items: object({ label: { type: "string" }, color, shape: { type: "string" }, stroke_color: color, stroke_width: { type: "number" } }) },
      x: { type: "number" },
      y: { type: "number" }
    })
  },
  {
    name: "update_legend",
    description: "Change a legend (by id or title): title, show_title, x, y (canvas px), entries (replaces the list; shape is square, circle, triangle, diamond, star, line or dashed_line; the lines are horizontal, in color, stroke_width thick), show_border, show_divider, show_background, background_color, border_color, border_width, title_color, text_color, title_size, text_size, symbol_size, category_gap.",
    inputSchema: {
      type: "object",
      properties: {
        legend: { type: "string" },
        title: { type: "string" },
        show_title: { type: "boolean" },
        entries: { type: "array", items: object({ label: { type: "string" }, color, shape: { type: "string" }, stroke_color: color, stroke_width: { type: "number" } }) },
        x: { type: "number" },
        y: { type: "number" },
        show_border: { type: "boolean" },
        show_divider: { type: "boolean" },
        show_background: { type: "boolean" },
        background_color: color,
        border_color: color,
        border_width: { type: "number" },
        title_color: color,
        text_color: color,
        title_size: { type: "number" },
        text_size: { type: "number" },
        symbol_size: { type: "number" },
        category_gap: { type: "number" }
      },
      required: ["legend"],
      additionalProperties: false
    }
  },
  {
    name: "remove_legend",
    description: "Remove a legend (by id or title).",
    inputSchema: object({ legend: { type: "string" } }, ["legend"])
  },

  // View, undo, batches
  {
    name: "set_view_settings",
    description: "Change view settings of the active file, e.g. { \"layout\": \"radial\", \"labelSize\": 10, \"showBootstrap\": false }. Keys, types and allowed values: resource biloba://schema/view-settings.",
    inputSchema: object({ settings: { type: "object" } }, ["settings"])
  },
  {
    name: "set_notes",
    description: "Write the active file's notes (free text saved with the project; get_session shows them). text replaces the notes (an empty text clears them); with append, it is added on a new line after them. show draws the notes in the canvas's bottom-left corner and in exports (true) or not (false); left out, that stays as it is.",
    inputSchema: object({
      text: { type: "string" },
      append: { type: "boolean" },
      show: { type: "boolean" }
    }, ["text"])
  },
  {
    name: "undo",
    description: "Undo the last edits of the active file (each tool call that changed something is one step; run_commands is one step).",
    inputSchema: object({ steps: { type: "integer", minimum: 1 } })
  },
  {
    name: "redo",
    description: "Redo undone edits of the active file.",
    inputSchema: object({ steps: { type: "integer", minimum: 1 } })
  },
  {
    name: "run_commands",
    description: "Run several edit (or read) tools in order as one undo step. If any step fails, nothing is changed. Each step: { command: <tool name>, args: { … } }. File tools (open_file, save, …) and undo/redo cannot be steps.",
    inputSchema: object({
      steps: {
        type: "array",
        minItems: 1,
        items: object({ command: { type: "string" }, args: { type: "object" } }, ["command"])
      }
    }, ["steps"])
  }
];

// Tools that need the drawing (automation/imageCommands.js): the app draws it, the standalone server
// has the app page draw it in a headless browser.
export const imageTools = [
  {
    name: "screenshot",
    description: "A PNG image of the active tree as drawn (the whole drawing, as exported), to check what an edit looks like.",
    inputSchema: object({ width: { type: "integer", minimum: 200, maximum: 4000, description: "Image width in px (default 1200)." } })
  },
  {
    name: "export_image",
    description: "Export the drawing of the active tree to a file, as the Export menu does: svg, png, jpg or pdf (from the path's extension unless format is given). path must be absolute.",
    inputSchema: object({
      path: { type: "string" },
      format: { type: "string", enum: ["svg", "png", "jpg", "pdf"] },
      width: { type: "integer", minimum: 200, maximum: 4000, description: "png, jpg: image width in px (default 3000, at 300 dpi)." }
    }, ["path"])
  }
];
