# Biloba project files

A Biloba project (`.toml`) keeps a file's trees together with everything done to them: view settings, collapsed and rotated nodes, datasets, legends and notes. All of it applies to every tree of the file, so one project can hold several trees that share their annotations.

Projects are plain [TOML](https://toml.io) text and can be read and edited by hand. Nodes are always named by their leaves, never by internal numbers, so a project still fits its trees when they are written in another order or re-saved by another program.

## Using a project

1. Open a tree (Newick, Nexus, PhyloXML or NeXML) and work on it: change the view, collapse or rotate nodes, add datasets and legends, write notes.
2. Choose Save As → TOML to save everything as a Biloba project. After that, Save (Ctrl+S) writes back to the same file. Before Save or Save As → NWK writes a tree file, which cannot hold these edits, Biloba lists what would be lost and offers to save a project instead.
3. Open a project with Open, from the Library (Recent or a collection, see {doc}`../user-guide/library`), or by dragging it onto the window. It opens on its first tree, shown where it was when the project was saved.
4. In the desktop app, Save As → Save project to GitHub keeps the project in your own GitHub repository (see {doc}`../development/github-storage`).

## What a project holds

| Looks like | Part | What it keeps |
|---|---|---|
| ![Trees](../_static/project/trees.svg) | [Trees](#project-trees) | Every tree of the file as Newick text, with its name; clade names are the internal node names. |
| ![View settings](../_static/project/view.svg) | [View](#project-view) | Layout, sizes, colors and branch label symbols that differ from the defaults, and where the tree was on the canvas. |
| ![Collapsed and rotated nodes](../_static/project/edits.svg) | [Edits](#project-edits) | Which clades are collapsed into triangles and which nodes have their children drawn in reverse order. |
| ![Legend](../_static/project/legends.svg) | [Legends](#project-legends) | The legends drawn on the canvas, with their entries and position. |
| ![Datasets](../_static/project/datasets.svg) | [Datasets](#project-datasets) | Every dataset, written exactly as in a dataset file; every style, also those set by hand, is a dataset. |
| ![Notes](../_static/project/notes.svg) | [Notes](#project-notes) | Free text about the project, optionally drawn in the canvas's corner. |

## File format

There is no header: no version or app key. The only `[[array of tables]]` sections are the datasets (`[[dataset.<type>]]`) and the legends (`[[legends]]`); both keep their rows in a `data = """..."""` table. Comments (`# ...`) may go anywhere. A complete project looks like this:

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
sep = "\t"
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

## Parts of a project

(project-trees)=
### Trees `[trees]`

Every tree of the file, one `name = Newick` line per tree, in the order the trees appear in the file. Required, with at least one tree.

![Trees](../_static/project/trees.svg)

#### Data format

| Part | Meaning |
|---|---|
| key | The tree's name. Quote it when it has characters other than letters, digits, `_` and `-` (`"tree 2"`). Names are unique: when a file has two trees of the same name, Biloba writes the second as `"name (2)"`. |
| value | The Newick text, best as a 'literal string' so it needs no `\` escapes. Biloba writes it as described in [Newick as Biloba writes it](#newick-as-biloba-writes-it). |
| `[&R]` / `[&U]` | At the start of the Newick text: rooted (a short root branch is drawn in the rectangular layout) or unrooted. Without either, a tree is rooted when its root has two children. |
| clade names | The internal node names in the Newick text, e.g. `DE_clade` above. How they look is set in a `node` dataset (see [Datasets](#project-datasets)). |

TOML readers (Biloba too) keep keys in file order, except keys that are whole numbers (`1`, `2`, ...), which come first, in numeric order.

#### Example

```toml
[trees]
ANME-2d = '[&R] ((Alpha:0.1,Beta:0.2)[&support=95]:0.3,(Gamma:0.15,(Delta:0.05,Epsilon:0.07)DE_clade[&support=88]:0.2)[&support=70]:0.1);'
"tree 2" = '((Alpha:0.2,Gamma:0.1)90:0.2,(Beta:0.1,(Delta:0.3,Epsilon:0.05)60:0.1)85:0.2);'
```

(project-view)=
### View `[view]`

The settings of the right-hand panel and where the tree was shown. Only settings that differ from Biloba's defaults are written; settings that are not listed use the default.

![View settings](../_static/project/view.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `x`, `y`, `zoom` | Where the tree was shown when the project was saved: `x` and `y` are the pan offset in canvas pixels (like a legend's `x` and `y`), `zoom` the scale (1 = 100%). Always written. Without all three the tree is fitted to the canvas when it is opened. |
| `layout` | rectangular, radial (circular) or unrooted. Default rectangular. |
| `layout_scale_x`, `layout_scale_y` | Scaling factor, horizontal and vertical (the circular and unrooted layouts use one factor for both). Default 1. |
| `radial_rotation`, `radial_arc`, `radial_clockwise` | Circular layout: rotation and arc in degrees, and the direction. Default 40, 350, true. |
| `rectangular_rotation`, `rectangular_layout_style`, `invert_tree` | Rectangular layout: rotation in degrees, normal, slanted or rounded (rounded corners), and whether the tree is drawn upside down. Default 0, normal, false. |
| `show_root_branch` | Whether the short line before the root is drawn (rooted trees in the rectangular layout). Default true. |
| `unrooted_rotation` | Unrooted layout: rotation in degrees. Default 0. |
| `board_rotation` | Rotation of the whole drawing in steps of 90 degrees. Default 0. |
| `collapsed_style` | How a collapsed clade's triangle is drawn: normal or isosceles. Default normal. |
| `use_branch_lengths` | false draws every branch the same length. Default true. |
| `show_labels`, `label_font`, `label_size`, `label_color`, `label_shift` | Leaf labels: shown or not, font, size, color and shift in pixels. Default true, Arial, 12, #000000, 0. |
| `align_tips`, `guide_color`, `guide_width` | Align the leaf labels, and the color and width of the dashed guide lines to them. Default true, #5b5b5b, 0.5. |
| `sample_tip_labels` | In the circular and unrooted layouts, above 5,000 leaves only every n-th leaf label is drawn; false draws every label. Default true. The rectangular layout always draws every label. |
| `branch_color`, `branch_width` | Branch line color and width. Default #000000, 1. |
| `leaf_sorting` | sorted, reverse-sorted or not-sorted. Default sorted. |
| `ring_gap` | Gap between dataset tracks, in pixels. Default 13. |
| `show_scale`, `scale_bar_value` | The scale bar, and its length in branch length units (default: chosen automatically). It is hidden while the time axis is shown. Default true. |
| `show_notes` | true draws the project's notes in the canvas's bottom-left corner (and in exports). Default false. |
| `show_bootstrap` | Draw branch labels at all. Default true. |
| `node_label_source` | Which node value branch labels show: bootstrap (a support value, or a BEAST `posterior` / MrBayes `prob` when the node has none), sh-alrt, original, node-id, branch-length, or for time trees node-age and age-interval. Default bootstrap. |
| `node_label_decimals` | Decimal places of numeric branch labels. Default: branch lengths with 4, node ages with up to 4 significant digits, support values as written. |
| `node_label_style` | text, symbol or different-symbols (symbols chosen by value, see [`[view.branch_label]`](#project-branch-label)). Default text. |
| `node_label_min`, `node_label_max` | Only values in this range are shown. Default 0, 100. |
| `node_label_color`, `node_label_size`, `node_label_position`, `node_label_offset` | Branch label text: color, size, position along the branch in percent, and shift across it in pixels. Default #000000, 10, 50, 0. |
| `symbol_shape`, `symbol_fill_color`, `symbol_border_color`, `symbol_border_width`, `symbol_size` | The symbol of the symbol style: circle, triangle, star or rectangle, and its colors and sizes. Default circle, #A1A1A1, #000000, 1, 4. |
| `show_leaf_symbol`, `leaf_symbol_shape`, `leaf_symbol_fill_color`, `leaf_symbol_border_color`, `leaf_symbol_border_width`, `leaf_symbol_size` | A symbol at every leaf. Default true, circle, #000000, #000000, 0, 2. |
| `show_internal_symbol`, `internal_symbol_shape`, `internal_symbol_fill_color`, `internal_symbol_border_color`, `internal_symbol_border_width`, `internal_symbol_size` | A symbol at every internal node. Default false, circle, #000000, #000000, 0, 2. |
| `branch_lengths_are_time` | Whether branch lengths are time: auto (when the tree has node age intervals such as BEAST's `height_95%_HPD` or MCMCTree's `95%`, or all leaves are equally far from the root), yes or no. Node ages, and ages on the axis, are offered only for time trees; for other trees the axis measures distance from the root. Default auto. |
| `time_scale_mode`, `time_scale_factor`, `time_root_age` | How node ages are shown: factor multiplies them by `time_scale_factor` (for example 100 when MCMCTree's time unit is 100 million years); root-age scales them so the root's age, counted from the youngest leaf, is `time_root_age`. Default factor, 1, none. |
| `time_direction`, `time_offset`, `time_unit` | age counts back from the youngest leaf, which is `time_offset`; date counts forward, the youngest leaf being `time_offset` (a year such as 2020.5). `time_unit` is the unit written on the axis, such as Ma. Default age, 0, empty. |
| `show_time_axis`, `time_axis_position` | The axis along the branch length direction: node ages for time trees, distance from the root for other trees. Not drawn in the unrooted and slanted layouts or without branch lengths. In the rectangular layout it is below or above the tree; in the circular layout it runs along a radius in the circle's opening. Opening a tree file whose nodes have age intervals turns it on. Default false, below. |
| `time_axis_interval`, `time_axis_minor_ticks`, `time_axis_decimals` | Distance between labelled ticks (default: chosen automatically), the number of unlabelled ticks between two of them, and the decimal places of their labels (default: up to 4 significant digits). Default none, 0, none. |
| `time_axis_font_size`, `time_axis_color`, `time_axis_line_width`, `time_axis_title` | The axis's text size, color, line width and title (default: the time unit for time trees). Default 10, #000000, 1, empty. |
| `show_time_grid`, `time_grid_style`, `time_grid_color`, `time_grid_width`, `time_grid_minor` | Lines across the tree at the axis's ticks (circles in the circular layout), drawn with the axis: style (`"solid"`, `"dashed"`, or `"bands"`: solid lines with every other interval between labelled ticks shaded in a light tint of the color), color, width, and also at the unlabelled ticks or not. Default true, "solid", #d9d9d9, 0.8, false. |
| `show_node_bars`, `node_bar_source`, `node_bar_tips` | Node bars of time trees: each node's age interval drawn across the node. `node_bar_source` is the attribute holding the intervals (default: chosen from the tree, such as `height_95%_HPD` or `95%`); `node_bar_tips` draws them at leaves too. Opening a tree file whose nodes have age intervals turns them on. Default false, none, false. |
| `node_bar_style`, `node_bar_color`, `node_bar_opacity`, `node_bar_thickness`, `node_bar_border_color`, `node_bar_border_width` | bar draws a filled bar of `node_bar_thickness` pixels with an optional border; error-bar draws a line with end caps `node_bar_thickness` long, in the border color and width (at least 1). Default bar, #336633, 0.35, 8, #336633, 0. |
| `background` | Canvas background color. Default #ffffff. |

(project-branch-label)=
#### `[view.branch_label]`

The Branch Label section of the right-hand panel. `source` is the node value the symbols show (`bootstrap` by default, always written). Each symbol rule of the different-symbols style is a table `[view.branch_label.rules.N]`, numbered from 1 in order. Without any rules, Biloba's default rule is used.

| Key | Meaning |
|---|---|
| `min`, `max` | The values the rule applies to. |
| `shape` | circle, triangle, star or rectangle. |
| `fill_color`, `border_color` | Fill and outline color. |
| `border_width`, `size` | Outline width and symbol size, in pixels. |

#### Example

```toml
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
```

(project-edits)=
### Edits `[edits]`

The collapsed and rotated nodes, for every tree of the file. Optional, and so is each key.

![Collapsed and rotated nodes](../_static/project/edits.svg)

#### Data format

| Key | Meaning |
|---|---|
| `collapsed` | Nodes whose clade is drawn as a triangle. |
| `rotated` | Nodes whose children are drawn in reverse order. |

Both are lists of nodes named by leaves (see [How nodes are named](#how-nodes-are-named)). A node named by two leaves counts in a tree only where that tree has the same clade, the one whose first and last leaves they are; where the two leaves span a larger clade (another topology), it is left out of that tree. Unlike dataset rows, which use the closest common ancestor of the two leaves in every tree.

Clade names are not listed here: they are the internal node names in `[trees]`. How a name and a collapsed triangle look is set in datasets: a `node` dataset's `label_*` columns for the name, a `branch` dataset's `triangle_*` columns for the triangle (see {doc}`dataset/index`).

#### Example

```toml
[edits]
collapsed = [ [ "Delta", "Epsilon" ] ]
rotated = [ [ "Alpha", "Beta" ] ]
```

(project-legends)=
### Legends `[[legends]]`

One table per legend shown on the canvas, in drawing order. Legends and entries have no ids in the file.

![Legend](../_static/project/legends.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `name` | The legend's title. Several legends may have the same name. |
| `show_name` | Whether the title is drawn above the entries. A hidden title takes no room, and no divider is drawn under it. Default true. |
| `enabled` | `false` for a legend hidden with its eye button in the sidebar; it is not drawn or exported. Written only when false. Default true. |
| `x`, `y` | Position on the canvas, in pixels. Default 24, 72. A legend that would lie outside the canvas is drawn at its edge, with part of it showing. |
| `show_border`, `border_color`, `border_width` | The frame around the legend. Default false, #6b756b, 1. |
| `show_divider` | A line under the title. Default false. |
| `show_background`, `background_color` | The fill behind the legend. When false, the tree shows through. Default true, #ffffff. |
| `title_color`, `title_size` | Default #1f2621, 20. |
| `text_color`, `text_size` | Text of the entries. Default #242a25, 16. |
| `symbol_size`, `category_gap` | Size of the symbols and the space between entries, in pixels. Default 16, 7. |
| `sep` | Column separator of `data`, as in a dataset (`'\s'` when left out; Biloba writes tabs). |

#### Data format

`data` holds the entries as a table. The first non-empty line is the header row; its columns may come in any order and any case. Every further non-empty line is one entry; an empty cell takes the default. Lines starting with `#` are entries too, not comments.

| Column | Meaning |
|---|---|
| `label` | Required: the entry's text. |
| `shape` | square, circle, triangle, diamond, star, line (a horizontal line) or dashed_line. Default square. |
| `fill_color` | Symbol color. |
| `stroke_color`, `stroke_width` | Symbol outline. Default #4a554b, 1. Lines are drawn in `fill_color`, `stroke_width` thick, and have no outline. |

#### Example

```toml
[[legends]]
name = "Legend"
show_name = true
x = 24
y = 72
sep = "\t"
data = """
label	shape	fill_color	stroke_color	stroke_width
one	circle	#ff0000	#4a554b	1
"""
```

(project-datasets)=
### Datasets `[[dataset.<type>]]`

One table per dataset, exactly as in a dataset file (see {doc}`dataset/index`): `name`, the settings, `sep` and `data`. They are written last, in drawing order, and read in the order they appear in the file (also when datasets of different types alternate).

![Datasets](../_static/project/datasets.svg)

- Every style is a dataset. The node dialogs on the canvas write into `Manual leaf labels`, `Manual node symbols`, `Manual branch styles`, `Manual colored ranges` and `Manual colored strips`; the style rules of the toolbar are `Label style rules` and `Symbol style rules`. Their rows name nodes by leaves, so they are matched to every tree as it is shown.
- Only the rows that match one of the trees are kept, except in an `MSA`, which keeps every sequence (its consensus counts them all).
- `enabled = false` hides a dataset.

#### Example

```toml
[[dataset.node]]
name = "Manual node symbols"
sep = "\t"
data = """
id	node_size	shape	fill	border_color	border_width	scope	label_font_size	label_color	label_font_style	label_offset_x	label_offset_y
Delta|Epsilon						node	12
"""
```

(project-notes)=
### Notes `notes`

Free text about the project, written in the left sidebar's Notes. The only top-level key; optional. `show_notes = true` in `[view]` draws the notes in the canvas's bottom-left corner (and in exports), in dark grey.

![Notes](../_static/project/notes.svg)

#### Example

```toml
notes = '''
Sampled in 2024.
'''
```

## Newick as Biloba writes it

The same rules apply to exported Newick files, to Nexus trees and to the `[trees]` lines of a project, so other tree viewers such as FigTree read branch lengths, support values and internal node names:

- An internal node's name (its clade name in Biloba) is its label: `(B:0.1,C:0.1)INT1:0.1`.
- When no internal node of a tree has a name, support values are the labels: `(B:0.1,C:0.1)90:0.1` (also `76.5/88` for SH-aLRT/UFBoot).
- When any internal node has a name, every support value of that tree is written as an attribute after the name and before the branch length: `(B:0.1,C:0.1)INT1[&support=90]:0.1`, and `(D,E)[&support=88]` for a node without a name.
- Other attributes read from the tree (`[&posterior=0.98,...]`) are kept in the same `[&...]`; values with spaces or punctuation are `"quoted"`.
- Labels are quoted only when they have spaces or one of `( ) [ ] ' : ; , "`, with `'single quotes'` and `''` for a quote inside: `'E. coli K-12'`, `'it''s'`.

Biloba reads these and also: `"double quoted"` labels, `:0.1[90]` (support after the branch length), NHX `[&&NHX:name=INT1:B=90]` (`name` as the node name, `B` as support), and several `[...]` on one node (MrBayes), which are merged.

### How nodes are named

Nodes are named by the leaves of the tree, so `[edits]` fit every tree of the file however it is written (child order, re-saved by another program):

- a leaf by its name: `[ "Beta" ]`
- an internal node by two leaves whose closest common ancestor it is (Biloba writes the first and last leaf below the node): `[ "Delta", "Epsilon" ]`

A node that leaves cannot name — when a leaf name is empty or appears twice, or a node has a single child — is written with Biloba's internal number for it, e.g. `"n-12"`. That only fits the exact same Newick text.

When a project is opened, nodes that name nothing in any of its trees are skipped, and Biloba says how many in the status bar.

## Nexus projects

A project can also be saved as Nexus (`.nex`), for programs that only read Nexus. The trees are in a normal `TREES` block, and the project itself is in a private block:

```
BEGIN BILOBA;
  ENCODING BASE64TOML;
  DATA <the project file above, base64-encoded>;
END;
```
