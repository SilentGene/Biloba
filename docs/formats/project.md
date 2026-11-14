# Biloba project files

A Biloba project (`.toml`) holds a file's trees together with everything done to them: view
settings, datasets, legends, notes, and for each tree its collapsed and rotated nodes, colored
ranges, branch/label/node styles and clade names.

Projects are plain [TOML](https://toml.io) and can be read and edited by hand. The only
`[[array of tables]]` sections are the datasets (`[[dataset.<type>]]`); other lists of tables
(styles, ranges, legend entries) are lists of inline tables, one per line.

## Example

```toml
# Biloba project file
notes = '''
Sampled in 2024.
'''

[view]
layout = "radial"
branch_width = 2.5

[view.branch_label]
source = "bootstrap"

[view.branch_label.rules.1]
min = 0
max = 50
shape = "circle"
fill_color = "#ff0000"

[view.branch_label.rules.2]
min = 50
max = 101
shape = "circle"
fill_color = "#00aa00"

[trees]
ANME-2d = '((Alpha:0.1,Beta:0.2)95:0.3,(Gamma:0.15,(Delta:0.05,Epsilon:0.07)88:0.2)70:0.1);'
"tree 2" = '((Alpha:0.2,Gamma:0.1)90:0.2,(Beta:0.1,(Delta:0.3,Epsilon:0.05)60:0.1)85:0.2);'

[annotations.ANME-2d]
source = "ANME2d.treefile"
rooted = true
collapsed = [ [ "Delta", "Epsilon" ] ]
rotated = [ [ "Alpha", "Beta" ] ]
colored_ranges = [
  { id = "r1", label = "Range one", color = "#00aa00", nodes = [ [ "Alpha", "Beta" ], [ "Gamma" ] ] },
]
label_styles = [
  { node = [ "Beta" ], scope = "node", kind = "tip", bold = true },
]
clade_names = [
  { node = [ "Delta", "Epsilon" ], text = "DE clade" },
]

[legends.Legend]
x = 24
y = 72
entries = [
  { label = "one", fill_color = "#ff0000" },
]

[[dataset.heatmap]]
name = "Abundance"
color_max = "#430351"
sep = "\t"
data = """
id	S1	S2
Alpha	1	2
Beta	3	4
"""
```

## Top level

There is no header: no version or app key. The only top-level key is `notes` (free text,
optional); comments may go anywhere. A project opens on its first tree.

## `[view]`

View settings that differ from Biloba's defaults (`layout`, `branch_width`, `label_size`,
`show_scale`, ...); settings that are not listed use the default.

### `[view.branch_label]`

The Branch label section. `source` is which node label the symbols show (`bootstrap` by default,
always written). Each symbol rule is a table `[view.branch_label.rules.N]`, numbered from 1 in
order, with `min`, `max`, `shape`, `fill_color`, `border_color`, `border_width` and `size`. Without
any rules, Biloba's default rule is used.

## `[trees]`

One `name = Newick` line per tree, in the order the trees appear in the file. Required, with at
least one tree.

- The key is the tree's name; quote it when it has characters other than letters, digits, `_`
  and `-` (`"tree 2"`).
- The value is the Newick text, best as a 'literal string' so it needs no `\` escapes.
- Names are unique: when a file has two trees of the same name, Biloba writes the second as
  `"name (2)"`.
- TOML readers (Biloba too) keep keys in file order, except keys that are whole numbers (`1`,
  `2`, ...), which come first, in numeric order.

## `[annotations.<tree name>]`

What was done to one tree; `<tree name>` is its key in `[trees]`. Optional, and so is every key in
it.

| Key | Meaning |
|---|---|
| `source` | Where the tree came from (file name). |
| `rooted` | Whether the tree is treated as rooted. |
| `collapsed`, `rotated` | Lists of nodes (see below). |
| `colored_ranges` | Colored ranges; `nodes` lists the nodes a range covers. |
| `branch_styles`, `label_styles`, `node_styles` | Styles; `node` is the node styled, `scope` is `"node"` or `"clade"`. |
| `clade_names` | Names and triangle styles of clades; `node` is the clade. |

### How nodes are named

Nodes are named by the tips of the tree, so a project still fits its tree however the tree is
written (child order, re-saved by another program):

- a tip by its name: `[ "Beta" ]`
- an internal node by two tips whose closest common ancestor it is (Biloba writes the first and
  last tip below the node): `[ "Delta", "Epsilon" ]`

A node that tips cannot name — when a tip name is empty or appears twice, or a node has a single
child — is written with Biloba's internal number for it, e.g. `"n-12"`. That only fits the exact
same Newick text.

When a project is opened, nodes that no longer exist in the tree are skipped, and Biloba says how
many in the status bar.

## `[legends.<title>]`

One table per legend shown on the canvas, keyed by its title (made unique like tree names), with
its entries in `entries`.

## `[[dataset.<type>]]`

One table per dataset, exactly as in a dataset file (see [dataset.md](dataset.md)): `name`, the
settings, `sep` and `data`. They are written last, in drawing order, and read in the order they
appear in the file (also when datasets of different types alternate). Only the rows that match one
of the trees are kept, except in an `MSA`, which keeps every sequence (its consensus counts them
all). `enabled = false` hides a dataset.

## Nexus projects

A project can also be saved as Nexus (`.nex`), for programs that only read Nexus. The trees are in
a normal `TREES` block, and the project itself is in a private block:

```
BEGIN BILOBA;
  ENCODING BASE64TOML;
  DATA <the project file above, base64-encoded>;
END;
```
