# Biloba project files

A Biloba project (`.toml`) holds a file's trees together with everything done to them: view
settings, the collapsed and rotated nodes, datasets, legends and notes. All of it applies to every
tree of the file:

- Clade names are the internal node names in each tree's Newick text.
- Every style is a dataset. The node dialogs on the canvas write into `Manual leaf labels`,
  `Manual node symbols`, `Manual branch styles`, `Manual colored ranges` and `Manual colored
  strips`. Their rows name nodes by tips, so they are matched to every tree as it is shown.
- `[edits]` lists the collapsed and rotated nodes, also named by tips.

Projects are plain [TOML](https://toml.io) and can be read and edited by hand. The only
`[[array of tables]]` sections are the datasets (`[[dataset.<type>]]`) and the legends
(`[[legends]]`); both keep their rows in a `data = """..."""` table.

## Example

```toml
# Biloba project file
notes = '''
Sampled in 2024.
'''

[trees]
ANME-2d = '[&R] ((Alpha:0.1,Beta:0.2)[&support=95]:0.3,(Gamma:0.15,(Delta:0.05,Epsilon:0.07)DE_clade[&support=88]:0.2)[&support=70]:0.1);'
"tree 2" = '((Alpha:0.2,Gamma:0.1)90:0.2,(Beta:0.1,(Delta:0.3,Epsilon:0.05)60:0.1)85:0.2);'

[view]
x = 412.5
y = 318
zoom = 0.85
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
max = 100
shape = "circle"
fill_color = "#00aa00"

[edits]
collapsed = [ [ "Delta", "Epsilon" ] ]
rotated = [ [ "Alpha", "Beta" ] ]

[[legends]]
name = "Legend"
show_name = true
x = 24
y = 72
sep = "	"
data = """
label	shape	fill_color	stroke_color	stroke_width
one	circle	#ff0000	#4a554b	1
"""

[[dataset.heatmap]]
name = "Abundance"
color_max = "#430351"
sep = "\t"
data = """
id	S1	S2
Alpha	1	2
Beta	3	4
"""

[[dataset.branch]]
name = "Manual branch styles"
sep = "\t"
data = """
id	color	line_style	width	scope
Gamma|Epsilon	#aa0000	dashed	2	clade
"""

[[dataset.node]]
name = "Manual node symbols"
sep = "\t"
data = """
id	node_size	shape	fill	border_color	border_width	scope	label_font_size	label_color	label_font_style	label_offset_x	label_offset_y
Delta|Epsilon						node	12
"""
```

## Top level

There is no header: no version or app key. The only top-level key is `notes` (free text,
optional); comments may go anywhere. A project opens on its first tree.

## `[trees]`

One `name = Newick` line per tree, in the order the trees appear in the file. Required, with at
least one tree.

- The key is the tree's name; quote it when it has characters other than letters, digits, `_`
  and `-` (`"tree 2"`).
- The value is the Newick text, best as a 'literal string' so it needs no `\` escapes.
- Biloba starts the text with `[&R]` (rooted: a short root branch is drawn in the rectangular
  layout) or `[&U]` (unrooted). Without either, a tree is rooted when its root has two children.
- Biloba writes the Newick text as described in [Newick as Biloba writes it](#newick-as-biloba-writes-it).
- Names are unique: when a file has two trees of the same name, Biloba writes the second as
  `"name (2)"`.
- TOML readers (Biloba too) keep keys in file order, except keys that are whole numbers (`1`,
  `2`, ...), which come first, in numeric order.

## `[view]`

View settings that differ from Biloba's defaults (`layout`, `branch_width`, `label_size`,
`show_scale`, ...); settings that are not listed use the default.

`x`, `y` and `zoom` are where the tree was shown when the project was saved: `x` and `y` are the
pan offset in canvas pixels, like a legend's `x` and `y`, and `zoom` is the scale (1 = 100%).
Biloba always writes them. When the file is opened, each tree is first shown there; without all
three it is fitted to the canvas.

`show_notes = true` draws the project's `notes` in the canvas's bottom-left corner (and in
exports), in dark grey; it is switched on and off next to Notes in the left sidebar. The default
is `false`.

### `[view.branch_label]`

The Branch Label section of the inspector. `source` is which node label the symbols show (`bootstrap` by default,
always written). Each symbol rule is a table `[view.branch_label.rules.N]`, numbered from 1 in
order, with `min`, `max`, `shape`, `fill_color`, `border_color`, `border_width` and `size`. Without
any rules, Biloba's default rule is used.

## `[edits]`

The collapsed and rotated nodes, for every tree of the file. Optional, and so is each key.

| Key | Meaning |
|---|---|
| `collapsed` | Nodes whose clade is drawn as a triangle. |
| `rotated` | Nodes whose children are drawn in reverse order. |

Both are lists of nodes named by tips (see [How nodes are named](#how-nodes-are-named)). A node named
by two tips counts in a tree only where that tree has the same clade, the one whose first and last
tips they are; where the two tips span a larger clade (another topology), it is left out of that
tree. Unlike dataset rows, which use the closest common ancestor of the two tips in every tree.

Clade names are not listed here: they are the internal node names in `[trees]`. How a name and a
collapsed triangle look is set in datasets: a `node` dataset's `label_*` columns for the name, a
`branch` dataset's `triangle_*` columns for the triangle (see [dataset.md](dataset.md)).

## Newick as Biloba writes it

The same rules apply to exported Newick files, to Nexus trees and to the `[trees]` lines of a
project, so iTOL and FigTree read branch lengths, support values and internal node names:

- An internal node's name (its clade name in Biloba) is its label: `(B:0.1,C:0.1)INT1:0.1`.
- When no internal node of a tree has a name, support values are the labels:
  `(B:0.1,C:0.1)90:0.1` (also `76.5/88` for SH-aLRT/UFBoot).
- When any internal node has a name, every support value of that tree is written as an attribute
  after the name and before the branch length: `(B:0.1,C:0.1)INT1[&support=90]:0.1`, and
  `(D,E)[&support=88]` for a node without a name.
- Other attributes read from the tree (`[&posterior=0.98,...]`) are kept in the same
  `[&...]`; values with spaces or punctuation are `"quoted"`.
- Labels are quoted only when they have spaces or one of `( ) [ ] ' : ; , "`, with
  `'single quotes'` and `''` for a quote inside: `'E. coli K-12'`, `'it''s'`.

Biloba reads these and also: `"double quoted"` labels, `:0.1[90]` (iTOL's support after the
branch length), NHX `[&&NHX:name=INT1:B=90]` (`name` as the node name, `B` as support), and
several `[...]` on one node (MrBayes), which are merged.

### How nodes are named

Nodes are named by the tips of the tree, so `[edits]` fit every tree of the file however it is
written (child order, re-saved by another program):

- a tip by its name: `[ "Beta" ]`
- an internal node by two tips whose closest common ancestor it is (Biloba writes the first and
  last tip below the node): `[ "Delta", "Epsilon" ]`

A node that tips cannot name — when a tip name is empty or appears twice, or a node has a single
child — is written with Biloba's internal number for it, e.g. `"n-12"`. That only fits the exact
same Newick text.

When a project is opened, nodes that name nothing in any of its trees are skipped, and Biloba says
how many in the status bar.

## `[[legends]]`

One table per legend shown on the canvas, in drawing order:

- `name`: the legend's title. Several legends may have the same name.
- `show_name`: whether the title is drawn above the entries (default `true`). A hidden title takes
  no room, and no divider is drawn under it.
- The legend's settings: `x`, `y`, `show_border`, `show_divider`, `background_color`,
  `border_color`, `border_width`, `title_color`, `text_color`, `title_size`, `text_size`,
  `symbol_size`, `category_gap`. Missing ones take their defaults.
- `sep` and `data`: the entries as a table, like a dataset's (`sep` is `'\s'` when left out; Biloba
  writes tabs). The first non-empty line is the header row; its columns, in any order and any case,
  are `label` (required), `shape` (`square`, `circle`, `triangle`, `diamond`, `star`),
  `fill_color`, `stroke_color` and `stroke_width`. Every further non-empty line is one entry; an
  empty cell takes the default. Lines starting with `#` are entries too, not comments.

Legends and entries have no ids in the file.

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
