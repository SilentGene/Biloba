# Biloba dataset files

A dataset adds information to the open tree: it colors or renames tip labels, marks nodes with symbols, shades clades, or draws tracks of data beside the tips (strips, heatmaps, bar charts, presence/absence symbols).

Dataset files are [TOML](https://toml.io) text files (`.toml`) and can be written by hand or with any spreadsheet plus a text editor. Each dataset's rows name tips or clades of the tree; Biloba matches them by tip name and draws the dataset. Rows that match nothing are listed after loading, so you can see what did not fit. `examples/datasets/` has one example for every type.

The same explanations are in the app under Preferences → Dataset guide.

## Using a dataset

1. Open a tree first.
2. Drag a dataset file onto the window, or click + next to Datasets in the left sidebar.
3. The dataset appears in the Datasets list. Click it to change its settings in the right panel, hide it with its eye button, or drag to reorder the tracks.
4. To change the file itself, choose "Edit Dataset TOML manually"; errors point at the line to fix.
5. Datasets are saved inside the project file, so they come back when you open the project.

## Supported datasets

| Looks like | Dataset | What it does |
|---|---|---|
| ![Leaf label](../_static/datasets/leaf_label.svg) | [Leaf label](#dataset-leaf-label) | Change how tip labels look: color, background, size, bold/italic, or replace the text. |
| ![Node symbol](../_static/datasets/node.svg) | [Node symbol](#dataset-node) | Draw a symbol on tips or internal nodes, for example to mark important genomes or well-supported clades. |
| ![Branch style](../_static/datasets/branch.svg) | [Branch style](#dataset-branch) | Color, dash or thicken branches, for example to mark a lineage. Also sets how a collapsed clade's triangle looks. |
| ![Colored range](../_static/datasets/colored_range.svg) | [Colored range](#dataset-colored-range) | Shade the area behind a clade and optionally write its name, to show groups such as orders or families. |
| ![Colored strip](../_static/datasets/colored_strip.svg) | [Colored strip](#dataset-colored-strip) | A strip, line or bracket beside the tip labels marking groups of tips (habitat, taxonomy, cluster), with optional text. |
| ![Heatmap](../_static/datasets/heatmap.svg) | [Heatmap](#dataset-heatmap) | A grid of colored cells beside the tips, one column per sample or variable, colored by value. |
| ![Bar chart](../_static/datasets/bar.svg) | [Bar chart](#dataset-bar) | Bars beside the tips, one bar (or bar segment) per column, for values such as genome size or quality. |
| ![Binary (presence/absence)](../_static/datasets/binary.svg) | [Binary (presence/absence)](#dataset-binary) | One symbol per trait beside each tip: filled when present, outlined when absent, left out when unknown. Good for genes or traits. |
| ![Gene order](../_static/datasets/gene_order.svg) | [Gene order](#dataset-gene-order) | In a rectangular tree, plot genes by position and strand. Paste or import a TSV and load the matching Prodigal FASTA. The bp axis starts at the leftmost selected base of each row, with the same scale for all tips. |
| ![Sequence alignment](../_static/datasets/MSA.svg) | [Sequence alignment](#dataset-msa) | A multiple sequence alignment beside the tips, residues colored by scheme, with a consensus row, a conservation graph and a position ruler (rectangular layout only). |
| ![Timescale](../_static/datasets/timescale.svg) | [Timescale](#dataset-timescale) | Named intervals of the time axis, such as geological periods, drawn as colored bands beside the axis or behind the tree. Drawn only while the time axis is shown (Time Tree section), and not in the unrooted layout. |

## File format

Each dataset is one table that starts with `[[dataset.<type>]]` (two brackets), for example `[[dataset.heatmap]]`. Under it come `name` (required, in quotes) and any settings, all as `key = value` lines; settings left out use Biloba's default. Last come `sep`, the column separator, and `data`, the table between `"""` and `"""`:

```toml
[[dataset.heatmap]]
name = "Relative abundance (%)"
show_values = false
shape = "square"
color_min = "#fce74e"
color_mid = "#2a8f8c"
color_max = "#430351"
sep = "\t"
data = """
id	Sample_A	Sample_B	Sample_C
GCA_001234	0.0	0.03	0.012
GCA_005678	1.2	0.4	NA
"""
```

| Key | Meaning |
|---|---|
| `name` | Required: the dataset's name (text in quotes), shown in the dataset list. |
| *settings* | Optional, all directly in the table as `key = value`. Settings left out use Biloba's defaults. Each type below lists all of its settings with their defaults. |
| `sep` | The column separator: `'\s'` for any run of spaces and tabs (also used if `sep` is left out), `"\t"` (tab), `","` or `";"`. Write `'\s'` in single quotes: in `"..."` a backslash starts an escape, and `"\s"` is not valid TOML. With `'\s'` a cell cannot contain spaces; use `"\t"` for such tables. |
| `data` | Required: the table, as a multi-line text block. |

The first line of the table that does not start with `#` is the header and must have an `id` column (`id`, `ID` or `Id`); the other columns depend on the type. Every line starting with `#` is ignored, and so are empty lines. An empty cell means "not set": the row keeps the default for that column.

One file may hold several datasets, of the same or different types, one `[[dataset.<type>]]` table after the other; opening it adds each of them, in file order. A Biloba project stores its datasets the same way.

The file must be valid TOML. Text values go in quotes (`name = "Nodes"`, not `name = Nodes`); numbers and `true`/`false` do not. Inside `"""..."""` a backslash starts an escape as in any TOML text (`\t` is a tab, `\\` is one backslash). If the table holds backslashes that should stay as they are, such as Windows paths, write it between `'''` and `'''` instead: nothing inside is changed. Biloba does this itself when it saves such a table.

## How rows find tips

The id column says which tips or nodes a row is about. What it may contain depends on the dataset type:

| id | Means | Used by |
|---|---|---|
| `GCA_001234` | The tip with this name (upper/lower case does not matter for heatmap, bar and binary). | All types but timescale |
| `TipA\|TipB` | The clade whose closest common ancestor joins the two tips. Leaf label and colored strip use all tips in it; node, branch and colored range use the ancestor node. | Leaf label, node, branch, colored range, colored strip |
| `CONTAINS==GCA` | Every tip whose name contains GCA. | Leaf label, node, branch, colored range, colored strip |
| `NOT_CONTAINS==GCA` | Every tip whose name does not contain GCA. | Leaf label, node, branch, colored range, colored strip |
| `STARTS_WITH==GCA / ENDS_WITH==_ref` | Every tip whose name starts / ends with the text. | Leaf label, node, branch, colored range, colored strip |
| `EQUALS==GCA_001234` | The tip named exactly so. | Leaf label, node, branch, colored range, colored strip |
| `REGEX==^GC[AF]_[0-9]+` | Every tip whose name matches the regular expression (JavaScript syntax). | Leaf label, node, branch, colored range, colored strip |
| `CONTAINS_I==ref` | _I before == ignores upper/lower case (works with every pattern above). Patterns compare with the names in the tree file, not with changed labels. | Leaf label, node, branch, colored range, colored strip |
| `n-150` | Biloba's own number for a node (leaf label and colored strip use the tips below it). Only fits the exact same tree text; prefer TipA\|TipB. | Leaf label, node, branch, colored range, colored strip |

Heatmap, bar, binary and sequence alignment rows must name a single tip exactly. Timescale rows name intervals of the time axis, not tips.

Patterns (`CONTAINS==` to `REGEX==`) compare with the tip names in the tree file, not with labels changed by `new_label`. An empty pattern text or an invalid regular expression matches nothing. Leaf labels and strips use every tip in a clade; node symbols, branch styles and ranges use the clade's node.

## Types

(dataset-leaf-label)=

### Leaf label `[[dataset.leaf_label]]`

Change how tip labels look: color, background, size, bold/italic, or replace the text.

![Leaf label](../_static/datasets/leaf_label.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `font_size` | Label size, a number above 0. |
| `font_style` | Normal, Bold, Italic or Bold-Italic. |
| `font_color` | Text color, e.g. #d62728. |
| `background_color` | Color behind the label. |
| `new_label` | Text shown instead of the tip name. |

#### Example file `leaf_label.toml`

```toml
[[dataset.leaf_label]]
name = "Highlighted genomes"
sep = "\t"
data = """
id	font_size	font_style	font_color	background_color	new_label
GCA_001234		Bold	#d62728		
GCA_005678	14	Italic		#fff2cc	Strain X
CONTAINS==Methano			#336633		
"""
```

(dataset-node)=

### Node symbol `[[dataset.node]]`

Draw a symbol on tips or internal nodes, for example to mark important genomes or well-supported clades.

![Node symbol](../_static/datasets/node.svg)

The node dialogs on the canvas write symbols and the look of clade names into a `node` dataset named `Manual node symbols`, one row per node and scope; their rows win over the style rules. A row with only the `label_*` columns draws no symbol.

#### Settings

| Setting | Meaning |
|---|---|
| `node_size` | Symbol size, a number above 0. Used by every row that leaves its own empty. |
| `shape` | Circle, Triangle, Star or Rectangle. Used by every row that leaves its own empty. |
| `fill` | Fill color. Used by every row that leaves its own empty. |
| `border_color` | Border color. Used by every row that leaves its own empty. |
| `border_width` | Border width, 0 or more. Used by every row that leaves its own empty. |
| `scope` | node (only that node) or clade (that node and every node below it). Used by every row that leaves its own empty. Default node. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `node_size` | Symbol size, a number above 0. |
| `shape` | Circle, Triangle, Star or Rectangle. |
| `fill` | Fill color. |
| `border_color` | Outline color. |
| `border_width` | Outline width, 0 or more. |
| `scope` | node (only this node) or clade (this node and every node below it). |
| `label_font_size` | Size of the node's name. An internal node's name is its clade name, shown beside its triangle when the clade is collapsed. |
| `label_color` | Color of the name. |
| `label_font_style` | Normal, Bold, Italic or Bold-Italic. |
| `label_offset_x / label_offset_y` | Moves the name sideways / up and down, in pixels. |

#### Example file `node.toml`

```toml
[[dataset.node]]
name = "Marked nodes"
sep = "\t"
data = """
id	node_size	shape	fill	border_color	border_width	scope
GCA_001234	6	Circle	#d62728	#000000	1	node
GCA_001234|GCA_009999	8	Star	#ffbf00	#000000	1	node
"""
```

(dataset-branch)=

### Branch style `[[dataset.branch]]`

Color, dash or thicken branches, for example to mark a lineage. Also sets how a collapsed clade's triangle looks.

![Branch style](../_static/datasets/branch.svg)

The branch dialog on the canvas, and the triangle colors of the collapsed-clade dialog, write into a `branch` dataset named `Manual branch styles`. A row with only the `triangle_*` columns styles no branch.

#### Settings

| Setting | Meaning |
|---|---|
| `color` | Branch color. Used by every row that leaves its own empty. |
| `line_style` | solid, dashed or dotted. Used by every row that leaves its own empty. |
| `width` | Line width as a multiple of the tree's branch width (2 = twice as thick). Used by every row that leaves its own empty. |
| `scope` | node (only the branch leading to that node) or clade (that branch and every branch below it). Used by every row that leaves its own empty. Default node. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `color` | Branch color. |
| `line_style` | solid, dashed or dotted. |
| `width` | Line width as a multiple of the tree's branch width. |
| `scope` | node (only the branch leading to this node) or clade (that branch and every branch below it). |
| `triangle_fill` | Fill color of the triangle drawn when this clade is collapsed. |
| `triangle_border_color` | Outline color of that triangle. |
| `triangle_border_width` | Outline width of that triangle in pixels, 0 or more. |

#### Example file `branch.toml`

```toml
[[dataset.branch]]
name = "Lineages"
sep = "\t"
data = """
id	color	line_style	width	scope
GCA_001234|GCA_005678	#d62728	solid	2	clade
GCA_009999	#1f77b4	dashed		node
"""
```

(style-rules)=
### Style rules

The Style Editor button at the right end of the toolbar edits rules such as "every tip whose name contains `Ref`: bold, red, star symbol". They are kept as two ordinary datasets, saved with the project: the label styles as a `leaf_label` dataset named `Label style rules`, the symbols as a `node` dataset named `Symbol style rules`, one row per rule with the rule's pattern as `id`. Like all datasets they are matched again whenever the tree changes (other trees of the file, rerooting, pruning), and a rule matching no tip is kept.

Lower rows win over higher ones. Styles set on one tip by hand win over rules, and rules win over other datasets.

(dataset-colored-range)=

### Colored range `[[dataset.colored_range]]`

Shade the area behind a clade and optionally write its name, to show groups such as orders or families.

![Colored range](../_static/datasets/colored_range.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `scope` | Where ranges are drawn: Label (behind the tip labels), Clade (the clade's branches and labels) or Full (out to the edge of the tracks). Default Clade. |
| `color` | Range color. Default #d79a27. |
| `fill_opacity` | Opacity of the fill, 0 to 1. Default 0.16. |
| `border_opacity` | Opacity of the outline, 0 to 1. Default 0.42. |
| `border_width` | Outline width in pixels. Default 0.8. |
| `show_border` | false draws no outline. Default true. |
| `border_color` | Outline color. Default: the range's color. |
| `rounded_corner` | true rounds the corners. Default true. |
| `gradient` | true fades the fill from 10% of fill_opacity on the root side to all of it on the tip side. Default false. |
| `show_label` | true writes the range's name (range_label, else the id). Default true. |
| `label_font_size` | Size of the name. Default 10. |
| `rotate_label` | true writes the name along the outer edge of the range instead of across it. Default false. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `range_label` | Name written on the range (defaults to the id). |
| `scope` | Label (behind the tip labels), Clade (the clade's branches and labels) or Full (out to the edge of the tracks). |
| `color` | Range color. |
| `fill_opacity / border_opacity` | 0 to 1. |
| `border_width` | Outline width. |
| `show_border / border_color` | Whether to draw the outline, and its color (default: the range's color). |
| `rounded_corner / gradient` | TRUE or FALSE. |
| `show_label / label_font_size / rotate_label` | Whether and how the name is written. |
| *empty cell* | Uses the setting of the same name above (or its default). |

#### Example file `colored_range.toml`

```toml
[[dataset.colored_range]]
name = "Clades"
sep = "\t"
data = """
id	range_label	scope	color	fill_opacity	show_label
GCA_001234|GCA_005678	Clade A	Clade	#356638	0.16	TRUE
GCA_007777|GCA_009999	Clade B	Full	#1f77b4	0.2	TRUE
"""
```

(dataset-colored-strip)=

### Colored strip `[[dataset.colored_strip]]`

A strip, line or bracket beside the tip labels marking groups of tips (habitat, taxonomy, cluster), with optional text.

![Colored strip](../_static/datasets/colored_strip.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `strip_style` | Shape: box, line, square bracket, extended square bracket or curly bracket. Default box. |
| `start_position` | outside: a strip covers the whole rows of its first and last tips; middle: it runs from the center of the first tip to the center of the last. Default outside. |
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `strip_width` | Width of the strip in pixels. Default 15. |
| `box_border_width` | Outline width of the box style, in pixels. Default 1. |
| `box_border_color` | Outline color of the box style. Default #000000. |
| `line_width` | Line width of the line and bracket styles, in pixels. Default 2. |
| `show_labels` | true writes each row's strip_label. Default true. |
| `label_font_size` | Text size. Default 10. |
| `label_color` | Text color. Default #000000. |
| `label_color_auto` | true picks black or white text so it stands out on the strip color (inside labels only). Default false. |
| `label_position` | inside (on the strip) or outside (beyond it). Default inside. |
| `label_rotation` | Rotation in degrees. Default 90. |
| `label_shift` | Moves the text outward, in pixels. Default 0. |
| `show_name` | true writes the dataset's name before the first tip, like a bar chart's name. Default false. |
| `name_font_size` | Size of the name. Default 10. |
| `name_color` | Color of the name. Default #000000. |
| `name_rotation` | Degrees the text is turned clockwise, as iTOL's LABEL_ROTATION: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `name_shift` | Moves the name away from the track, in pixels. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `strip_label` | Text written by the strip. |
| `color` | Strip color. |
| `strip_style, strip_width, …` | Any setting above can also be given per row as a column. |

#### Example file `colored_strip.toml`

```toml
[[dataset.colored_strip]]
name = "Habitat"
strip_style = "box"
show_labels = true
label_position = "outside"
strip_width = 15
sep = "\t"
data = """
id	strip_label	color
GCA_001234|GCA_005678	Marine	#1f77b4
GCA_007777|GCA_009999	Soil	#8c564b
"""
```

(dataset-heatmap)=

### Heatmap `[[dataset.heatmap]]`

A grid of colored cells beside the tips, one column per sample or variable, colored by value.

![Heatmap](../_static/datasets/heatmap.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `attach_to_labels` | true draws the track right behind each tip label instead of in the aligned column after the longest label (rectangular layout only; no column names or background). Default false. |
| `background_color` | Color drawn behind the whole heatmap. Default: none. |
| `show_values` | true writes each value in its cell. Default false. |
| `round_values` | Number of decimals shown. Default: not rounded. |
| `values_sci_notation` | true writes values in scientific notation (1.2e+3). Default false. |
| `value_auto_color` | true picks black or white value text so it stands out on the cell; false uses the tip label color. Default true. |
| `binary_threshold` | When set, a value above it counts as 1 and any other as 0, so cells only show which values pass it. Default: not set. |
| `shape` | Cell shape: rectangle, rectangle_rounded, square, circle or triangle. Default rectangle. |
| `width_factor` | Width of rectangle cells relative to their height. Default 1. |
| `col_spacing` | Gap between columns, in pixels. Default 0. |
| `row_spacing` | Gap between rows, in pixels. Default 0. |
| `color_min` | Color of the lowest value of each column. Default #DAEAD2. |
| `color_mid` | Color halfway between the lowest and highest value; left out, the colors go straight from color_min to color_max. Default: not set. |
| `color_max` | Color of the highest value of each column. Default #C10077. |
| `color_nan` | Color of missing values (empty cells, NA). Default #000000. |
| `border_width` | Cell outline width in pixels; 0 draws none. Default 0. |
| `border_color` | Cell outline color. Default #000000. |
| `show_colname` | true writes the column names. Default true. |
| `colname_size` | Size of the column names. Default 10. |
| `colname_color` | Color of the column names. Default #000000. |
| `colname_position` | top (above the first tip) or bottom (below the last tip). Default top. |
| `colname_rotation` | Degrees the text is turned clockwise, as iTOL's LABEL_ROTATION: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `colname_distance` | Space between the names and the heatmap, in pixels. Default 8. |
| `colname_shift` | Moves the names along the heatmap edge, in pixels: sideways in the rectangular layout, outward along the radius in the circular layout. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `id` | Tip name. |
| *any other column* | One heatmap column; cells are numbers. Anything that is not a number (empty, NA) is drawn as missing. |

#### Example file `heatmap.toml`

```toml
[[dataset.heatmap]]
name = "Relative abundance (%)"
show_values = false
shape = "square"
color_min = "#fce74e"
color_mid = "#2a8f8c"
color_max = "#430351"
sep = "\t"
data = """
id	Sample_A	Sample_B	Sample_C
GCA_001234	0.0	0.03	0.012
GCA_005678	1.2	0.4	NA
"""
```

(dataset-bar)=

### Bar chart `[[dataset.bar]]`

Bars beside the tips, one bar (or bar segment) per column, for values such as genome size or quality.

![Bar chart](../_static/datasets/bar.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `bar_style` | How the columns are combined: stacked (one bar of segments), grouped (thinner bars side by side), percent-stacked (segments as shares of the row's total) or faceted (one chart per column, next to each other). Default stacked. |
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `background_color` | Color drawn behind the chart. Default: none. |
| `height_factor` | Height of the longest bar (its length along the value axis, the size of one chart) as a multiple of the automatic height, which follows the gap between tracks. Default 1. |
| `width_factor` | Bar width (its thickness) relative to the tip spacing. Default 1. |
| `border_width` | Bar outline width in pixels; 0 draws none. Default 0. |
| `border_color` | Bar outline color, also used for the baseline. Default #000000. |
| `show_baseline` | true draws a light line along the base of the bars. Default true. |
| `show_y_axis` | true draws the value axis in black below the last tip (in the circular layout, along the radius after the last tip), with short ticks at round values and the values beside them (in percent for percent-stacked; one axis per chart when faceted). The numbers use label_font_size. Default false. |
| `show_grid` | true draws gray grid lines across the chart at the axis ticks: straight lines in the rectangular layout, arcs (rings when the tips go all around) in the circular layout. Default false. |
| `color_palette` | Colors of the columns, in order, as a list: ["#1f77b4", "#ff7f0e"]. Default: blue, orange, green, red. |
| `show_values` | true writes each value on its bar. Default false. |
| `value_font_size` | Size of the values. Default 10. |
| `value_color` | Color of the values (when value_color_auto is off, or the value is outside the bar). Default #000000. |
| `value_color_auto` | true picks black or white text so it stands out on the bar. Default true. |
| `value_position` | inside-top, inside-center, inside-bottom, outside-top or outside-bottom (top is the end of the bar, bottom its base). Default inside-center. |
| `value_rotation` | Rotation of the values in degrees. Default 0. |
| `value_shift` | Moves the values along the bar, in pixels. Default 0. |
| `round_values` | Number of decimals shown. Default: not rounded. |
| `show_labels` | true writes the chart's title (the dataset name, or each column name when faceted) above the track. Default true. |
| `label_font_size` | Text size. Default 10. |
| `label_color` | Text color. Default #000000. |
| `label_rotation` | Degrees the text is turned clockwise, as iTOL's LABEL_ROTATION: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `label_shift` | Moves the text away from the track, in pixels. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `id` | Tip name. |
| *any other column* | One bar series; cells are numbers. |

#### Example file `bar.toml`

```toml
[[dataset.bar]]
name = "Genome quality"
bar_style = "grouped"
color_palette = ["#1f77b4", "#ff7f0e"]
sep = "\t"
data = """
id	Completeness	Contamination
GCA_001234	79.8	2.7
GCA_005678	95.1	0.4
"""
```

(dataset-binary)=

### Binary (presence/absence) `[[dataset.binary]]`

One symbol per trait beside each tip: filled when present, outlined when absent, left out when unknown. Good for genes or traits.

![Binary (presence/absence)](../_static/datasets/binary.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `attach_to_labels` | true draws the track right behind each tip label instead of in the aligned column after the longest label (rectangular layout only; no column names or background). Default false. |
| `shape` | Symbol of each column, as a list used in turn: ["circle", "star"]. square, circle, star, triangle-up, triangle-down, triangle-left, triangle-right, checkmark, cross, arrow-up, arrow-down, arrow-left or arrow-right. In the circular layout each symbol turns with its tip, so right means outward. Default square. |
| `size_factor` | Symbol size relative to the tip spacing. Default 1. |
| `spacing_factor` | Gap between symbols, relative to the symbol size. Default 0.2. |
| `border_width` | Symbol outline width in pixels. Default 1. |
| `color_palette` | Colors of the columns, in order, as a list. Default: #f8766d, #d89000, #39b600, #00bfc4. |
| `show_labels` | true writes the column names above the track. Default true. |
| `label_font_size` | Text size. Default 10. |
| `label_color` | Text color. Default #000000. |
| `label_rotation` | Degrees the text is turned clockwise, as iTOL's LABEL_ROTATION: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `label_shift` | Moves the text away from the track, in pixels. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `id` | Tip name. |
| *any other column* | One trait: 1 = filled symbol, 0 = outline, -1 = no symbol. |

#### Example file `binary.toml`

```toml
[[dataset.binary]]
name = "Genes present"
shape = ["square", "circle", "star"]
color_palette = ["#f8766d", "#00bfc4", "#7cae00"]
sep = "\t"
data = """
id	nosZ	nirK	amoA
GCA_001234	1	0	-1
GCA_005678	0	1	1
"""
```

(dataset-gene-order)=

### Gene order `[[dataset.gene_order]]`

In a rectangular tree, plot genes by position and strand. Paste or import a TSV and load the matching Prodigal FASTA. The bp axis starts at the leftmost selected base of each row, with the same scale for all tips.

![Gene order](../_static/datasets/gene_order.svg)

#### Settings

| Setting | Meaning |
|---|---|
| `coordinates` | Saved automatically from FASTA for the IDs in the table. |
| `arrow_style` | block, swallowtail, thin or none. |
| `track_width, height_factor, border_width` | Track width, relative gene height and outline width. |
| `color_palette` | Colors in column order. |
| `show_axis, show_legend, show_labels` | Show the bp scale, color key and names that fit. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

Start with id and include at least one gene column. Use tab separators so empty cells retain their positions.

| Column | Meaning |
|---|---|
| `id` | One tree tip per row. |
| *any other column* | Use a gene name as the column heading. Enter short IDs from one contig per row. Leave absent genes blank. Separate copies with a semicolon. |

#### Example file `gene_order.toml`

```toml
[[dataset.gene_order]]
name = "Gene order"
arrow_style = "block"
coordinates = ["scf_A_1 1 435 1", "scf_A_2 511 900 -1", "scf_B_1 251 670 -1", "scf_B_2 727 1176 1"]
sep = "\t"
data = """
id	sfg1	sfg2
Tip_A	scf_A_1	scf_A_2
Tip_B	scf_B_2	scf_B_1
"""
```

(dataset-msa)=

### Sequence alignment `[[dataset.MSA]]`

A multiple sequence alignment beside the tips, residues colored by scheme, with a consensus row, a conservation graph and a position ruler (rectangular layout only).

![Sequence alignment](../_static/datasets/MSA.svg)

`data` holds aligned sequences in FASTA form instead of a table, so there is no `sep`. A line starting with `>` names a sequence (a tip name); the lines up to the next `>` are its residues, spaces dropped. `-`, `.` and `~` are gaps. Lines starting with `#` are ignored. All sequences must be equally long, and a name may appear once.

Drawn only in the rectangular layout. The consensus and conservation count every sequence of the dataset, whether a tip matches it or not; a project keeps them all.

#### Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `color_scheme` | Residue colors: auto (nucleotide for DNA/RNA, else clustal), none, clustal, zappo, taylor, hydrophobicity, helix, strand, turn, buried, nucleotide or custom. Default auto. |
| `custom_colors` | Colors for color_scheme = "custom", as an inline table: { A = "#d2d0c9", G = "#746f69" }. |
| `start_position` | First position shown, counting from 1. Default 1. |
| `end_position` | Last position shown. Default: at most 1000 positions. |
| `size_factor` | Letter size relative to the tip spacing (0.1 to 4); also sets the column width. Default 1. |
| `show_residues` | true writes the residue letters. Default true. |
| `show_ruler` | true draws a position ruler above the tips. Default true. |
| `inverse_gaps` | true draws gaps as dark cells. Default false. |
| `highlight` | none, consensus or reference: residues that differ from the consensus, or from the closest reference sequence above them, are shown as dots. Default none. |
| `references` | Names of the reference sequences, as a list: ["GCA_001234"]. |
| `highlight_disagreements` | true dots the residues that agree instead. Default false. |
| `colored_dots` | true keeps the residue color behind dots. Default true. |
| `mark_references` | true draws a box around reference rows. Default false. |
| `reference_fill` | Fill color of that box. Default #ff0000. |
| `reference_border_color` | Outline color of that box. Default #ff0000. |
| `reference_border_width` | Outline width of that box, in pixels. Default 1. |
| `show_consensus` | true draws a consensus row below the tips. Default true. |
| `consensus_threshold` | Percent of sequences that must share a column's most common residue for it to be the consensus (else -). Default 50. |
| `ignore_gaps` | true counts only sequences without a gap in that column. Default false. |
| `show_conservation` | true draws a graph of that share per column. Default true. |
| `conservation_colors` | true colors the graph: green above 95 %, orange above 30 %, red below. Default false. |

#### Data format

| Column | Meaning |
|---|---|
| `>name` | Starts a sequence; the name is a tip name (upper/lower case does not matter, and a name with spaces also matches by its first word). |
| *residue lines* | The aligned sequence, on as many lines as needed; spaces are dropped, - and . are gaps. All sequences must be equally long. |

#### Example file `MSA.toml`

```toml
[[dataset.MSA]]
name = "McrA alignment"
color_scheme = "clustal"
highlight = "consensus"
data = """
>GCA_001234
MADKLFINALKKKFEESPEEKY
>GCA_005678
MADKLFLNALKKKFAEDP-EKY
"""
```

(dataset-timescale)=

### Timescale `[[dataset.timescale]]`

Named intervals of the time axis, such as geological periods, drawn as colored bands beside the axis or behind the tree. Drawn only while the time axis is shown (Time Tree section), and not in the unrooted layout.

![Timescale](../_static/datasets/timescale.svg)

Start and end are compared with the time axis as it is shown, so the same dataset fits a tree whose ages are scaled to Ma in the Time Tree section; rows outside the axis are not drawn. The bands are drawn with the time axis, so turn the axis on to see them.

The Time Tree section makes such a dataset from the International Chronostratigraphic Chart of the International Commission on Stratigraphy (ICS, CC BY 4.0): choose the ranks (eon, era, period, epoch, age) and click Add as dataset. The ages must be ages before present in Ma (set Unit to Ma). It keeps the intervals that reach into the tree's ages, with the chart's colors and codes as `short_label`, the coarsest rank farthest from the tree.

#### Settings

| Setting | Meaning |
|---|---|
| `position` | below or above: rows beside the time axis, under or over a rectangular tree (the axis moves past them) and along the axis in the opening of a circular one. behind: the intervals of the highest level (the finest division, such as periods) as columns behind the whole tree (rings in the circular layout). Default below. |
| `band_height` | Height of one row, in pixels. Default 14. |
| `level_gap` | Space between rows, in pixels. Default 0. |
| `opacity` | Opacity of the bands, 0 to 1. Default 1. |
| `border_width` | Outline width of the rows, in pixels; 0 draws none. Default 0.5. |
| `border_color` | Outline color. Default #ffffff. |
| `show_labels` | true writes each interval's name in its band, or its short_label when the name does not fit, or nothing when neither fits. Default true. |
| `label_font_size` | Text size. Default 9. |
| `label_color` | Text color, or auto: black or white, whichever reads better on the band. Default auto. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

#### Data format

The id, start and end columns are required; the others are optional.

| Column | Meaning |
|---|---|
| `id` | Name of the interval, such as Cretaceous. Rows name intervals, not tips. |
| `start` | Where the interval begins, in the units of the time axis as shown (for example Ma after the Time Tree section's scale). |
| `end` | Where it ends. Either of start and end may be the older one. |
| `color` | Band color. Default #d9d9d9. |
| `short_label` | Shorter name, written when the id does not fit, such as K. |
| `level` | Row, a whole number: 1 is the row farthest from the tree, higher levels lie closer to it (for example 1 for eras, 2 for periods). Default 1. |

#### Example file `timescale.toml`

```toml
[[dataset.timescale]]
name = "Cenozoic periods"
band_height = 16
sep = "\t"
data = """
id	start	end	color	short_label	level
Cenozoic	66	0	#F2F91D	Cz	1
Paleogene	66	23.04	#FD9A52	Pg	2
Neogene	23.04	2.58	#FFE619	N	2
Quaternary	2.58	0	#F9F97F	Q	2
"""
```

## Errors

When a dataset cannot be read, Biloba says where:

- `Line 2, column 8: ...`: the file is not valid TOML at that spot (often a text value without quotes).
- `Line 9: node_size "big" for B must be a number above 0`: a cell of the table has a value the column does not accept. The line number counts from the top of the file.
- `[[dataset.node]] name must be text in quotes`, `[[dataset.node]] sep must be text`: a setting has the wrong kind of value.
