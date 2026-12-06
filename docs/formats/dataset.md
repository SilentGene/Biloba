# Biloba dataset files

A dataset adds information to a tree: label styles, node symbols, branch styles, colored ranges, colored strips,
heatmaps, bar charts, binary traits or sequence alignments. Dataset files are [TOML](https://toml.io) (`.toml`) and can
be written by hand or with any spreadsheet plus a text editor. `examples/datasets/` has one
example for every type.

## Layout

Each dataset is one table that starts with `[[dataset.<type>]]` (two brackets) and holds its name,
its settings, the column separator and the data table:

```toml
[[dataset.heatmap]]
name = "Relative abundance (%)"   # required, shown in the dataset list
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

| Key | Meaning |
|---|---|
| `name` | Required: the dataset's name (text in quotes). |
| settings | Optional, all directly in the table as `key = value` (see each type below). Settings left out use Biloba's defaults. Each type below lists all of its settings; the in-app Dataset guide gives each one's meaning and default. |
| `sep` | The column separator: `'\s'` for any run of spaces and tabs (also used if `sep` is left out), `"\t"` (tab), `","` or `";"`. Write `'\s'` in single quotes: in `"..."` a backslash starts an escape, and `"\s"` is not valid TOML. With `'\s'` a cell cannot contain spaces; use `"\t"` for such tables. |
| `data` | Required: the table, as a multi-line text block. |

One file may hold several datasets, of the same or different types, one `[[dataset.<type>]]`
table after the other; opening it adds each of them, in file order. A Biloba project stores its
datasets the same way.

The file must be valid TOML. Text values go in quotes (`name = "Nodes"`, not `name = Nodes`);
numbers and `true`/`false` do not.

The table is written between `"""` and `"""`. Inside it, a backslash starts an escape as in any TOML
text (`\t` is a tab, `\\` is one backslash). If the table holds backslashes that should stay as they
are, such as Windows paths, write it between `'''` and `'''` instead: nothing inside is changed.
Biloba does this itself when it saves such a table.

## The data table

- The first line that does not start with `#` is the header. It must have an `id` column (any case:
  `id`, `ID`, `Id`). The other columns depend on the type.
- Every line starting with `#` is ignored, and so are empty lines.
- An empty cell means "not set": the row keeps the default for that column.

### What `id` can be

| `id` | Points at |
|---|---|
| a tip name, e.g. `Seamount-1` | that tip |
| `TipA\|TipB` | the closest common ancestor of the two tips (the clade they span) |
| `CONTAINS==GCA` | every tip whose name contains `GCA` |
| `NOT_CONTAINS==GCA` | every tip whose name does not contain `GCA` |
| `STARTS_WITH==GCA` | every tip whose name starts with `GCA` |
| `ENDS_WITH==_ref` | every tip whose name ends with `_ref` |
| `EQUALS==Seamount-1` | the tip named exactly `Seamount-1` |
| `REGEX==^GC[AF]_[0-9]+` | every tip whose name matches the regular expression (JavaScript syntax) |
| a Biloba node number, e.g. `n-150` | that node, in the exact tree it was made for |

The patterns above (`CONTAINS==` to `REGEX==`) compare with the tip names in the tree file, not with
labels changed by `new_label`. Upper and lower case must match, unless `_I` is added before `==`:
`CONTAINS_I==ref` also matches `Ref` and `REF`, `REGEX_I==^ref` ignores case in the expression. An
empty pattern text or an invalid regular expression matches nothing.

Only `leaf_label`, `node`, `branch`, `colored_range` and `colored_strip` accept all of these (leaf
labels and strips use every tip in the clade; node symbols, branch styles and ranges use the clade's
node).
`heatmap`, `bar` and `binary` rows must name one tip exactly (upper/lower case does not matter);
so must the sequence names of an `MSA`, which may also match by their first word.

Rows whose `id` matches nothing in the tree are listed when the dataset is loaded. The same
explanations, with a drawing of each type, are in the app under Preferences → Dataset guide.

## Types

(dataset-leaf-label)=
### `leaf_label`: label styles

Columns: `font_size` (number above 0), `font_style` (`Normal`, `Bold`, `Italic` or `Bold-Italic`),
`font_color`, `background_color`, `new_label` (replaces the label text).

(dataset-node)=
### `node`: node symbols

Columns: `node_size` (number above 0), `shape` (`Circle`, `Triangle`, `Star`, `Rectangle`, ...),
`fill`, `border_color`, `border_width` (0 or more), `scope` (`node`, or `clade` for every node below).
The same six names can also be given once as settings of the dataset; they apply to every row that
leaves its own column empty. A row's own value wins.

Optional columns for the node's name: `label_font_size`, `label_color`, `label_font_style`
(`Normal`, `Bold`, `Italic` or `Bold-Italic`), `label_offset_x`, `label_offset_y` (pixels). An
internal node's name is its clade name (the node's label in the Newick text), shown beside its
triangle when the clade is collapsed. A row with only these columns draws no symbol.

The node dialogs on the canvas write symbols and the look of clade names into a `node` dataset
named `Manual node symbols`, one row per node and scope; their rows win over the style rules.

(dataset-branch)=
### `branch`: branch styles

Columns: `color`, `line_style` (`solid`, `dashed` or `dotted`), `width` (a multiple of the tree's
branch width, above 0), `scope` (`node`: the branch leading to this node; `clade`: that branch and
every branch below it). The same four names can also be given once as settings of the dataset; they
apply to every row that leaves its own column empty.

Optional columns for a collapsed clade's triangle: `triangle_fill`, `triangle_border_color`,
`triangle_border_width` (pixels, 0 or more). A row with only these columns styles no branch.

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

The branch dialog on the canvas, and the triangle colors of the collapsed-clade dialog, write into a
`branch` dataset named `Manual branch styles`.

### Style rules

The Style Editor button at the right end of the toolbar edits rules such as "every tip whose name
contains `Ref`: bold, red, star symbol". They are kept as two ordinary datasets, saved with the
project: the label styles as a `leaf_label` dataset named `Label style rules`, the symbols as a
`node` dataset named `Symbol style rules`, one row per rule with the rule's pattern as `id`. Like
all datasets they are matched again whenever the tree changes (other trees of the file, rerooting,
pruning), and a rule matching no tip is kept.
Lower rows win over higher ones. Styles set on one tip by hand win over rules, and rules win over
other datasets.

(dataset-colored-range)=
### `colored_range`: colored ranges behind clades

Columns: `range_label`, `rounded_corner`, `scope` (`Label`, `Clade` or `Full`), `color`,
`fill_opacity`, `border_opacity`, `border_width`, `show_border`, `border_color` (default: the
range's color), `show_label`, `label_font_size`, `rotate_label`.
Settings (used for every row that leaves the column of the same name empty): `scope`, `color`,
`fill_opacity`, `border_opacity`, `border_width`, `show_border`, `border_color`, `rounded_corner`, `show_label`, `label_font_size`,
`rotate_label`.

(dataset-colored-strip)=
### `colored_strip`: a strip next to the labels

Columns: `strip_label`, `color`, and optionally per-row overrides of the settings below.
Settings: `strip_style` (`box`, `line`, `square bracket`, `extended square bracket` or
`curly bracket`), `start_position` (`outside` or `middle`), `margin_left`, `strip_width`,
`box_border_width`, `box_border_color`, `line_width`, `show_labels`, `label_font_size`,
`label_color`, `label_color_auto`, `label_position` (`inside` or `outside`), `label_rotation`,
`label_shift`.

(dataset-heatmap)=
### `heatmap`

Every column after `id` is one heatmap column; cells are numbers (anything else is shown as missing).
Each column is colored from its own lowest value (`color_min`) to its highest (`color_max`).
Settings: `margin_left`, `attach_to_labels`, `background_color`, `show_values`, `round_values`, `values_sci_notation`,
`value_auto_color`, `binary_threshold`, `shape` (`rectangle`, `rectangle_rounded`, `square`,
`circle` or `triangle`), `width_factor`, `col_spacing`, `row_spacing`, `color_min`, `color_mid`,
`color_max`, `color_nan`, `border_width`, `border_color`, `show_colname`, `colname_size`,
`colname_color`, `colname_position` (`top` or `bottom`), `colname_rotation` (degrees; in the circular
layout, relative to the text running along the arc), `colname_distance` (pixels between the names and
the heatmap, default 8) and `colname_shift` (pixels along the heatmap edge: sideways in the
rectangular layout, outward along the radius in the circular layout, default 0).

(dataset-bar)=
### `bar`: bar charts

Every column after `id` is one bar; cells are numbers.
Settings: `bar_style` (`stacked`, `grouped`, `percent-stacked` or `faceted`), `margin_left`,
`background_color`, `max_width`, `height_factor`, `border_width`, `border_color`, `show_y_axis`,
`color_palette` (a list), `show_values`, `value_font_size`, `value_color`, `value_color_auto`,
`value_position` (`inside-top`, `inside-center`, `inside-bottom`, `outside-top` or
`outside-bottom`), `value_rotation`, `value_shift`, `round_values`, and for the title above the
chart `show_labels`, `label_font_size`, `label_color`, `label_rotation`, `label_shift`.

(dataset-binary)=
### `binary`: binary traits

Every column after `id` is one trait: `1` a filled symbol, `0` an outline, `-1` no symbol.
Settings: `margin_left`, `attach_to_labels`, `shape` (a list used in turn), `size_factor`, `spacing_factor`,
`border_width`, `color_palette` (a list), and for the column names `show_labels`,
`label_font_size`, `label_color`, `label_rotation`, `label_shift`.

(dataset-msa)=
### `MSA`: multiple sequence alignments

`data` holds aligned sequences in FASTA form instead of a table, so there is no `sep`:

```toml
[[dataset.MSA]]
name = "McrA alignment"
color_scheme = "clustal"
highlight = "reference"
references = ["GCA_001234"]
data = """
>GCA_001234
MADKLFINALKKKFEESPEEKY
>GCA_005678
MADKLFLNALKKKFAEDP-EKY
"""
```

A line starting with `>` names a sequence (a tip name); the lines up to the next `>` are its
residues, spaces dropped. `-`, `.` and `~` are gaps. Lines starting with `#` are ignored. All
sequences must be equally long, and a name may appear once.

Drawn only in the rectangular layout: a row of residue cells per tip, a position ruler above the
tips, and a consensus row and conservation graph below them. The consensus and conservation count
every sequence of the dataset, whether a tip matches it or not; a project keeps them all.

Settings: `color_scheme` = `auto` (nucleotide for DNA/RNA, else clustal), `none`,
`clustal`, `zappo`, `taylor`, `hydrophobicity`, `helix`, `strand`, `turn`, `buried`, `nucleotide`
or `custom`; `custom_colors`, an inline table such as `{ A = "#d2d0c9", G = "#746f69" }`, used by
`custom`; `start_position` and `end_position`, 1-based and inclusive; without `end_position` at most
1000 positions are shown; `size_factor`, the font size relative to the tip spacing, which also sets
the column width; `show_residues`; `show_ruler`; `inverse_gaps`, gaps drawn as dark cells;
`margin_left`; `highlight` = `none`, `consensus` or `reference`: residues that differ
from the consensus, or from the closest reference above them, become dots; `references`, a list of
sequence names; `highlight_disagreements`, dot the matching residues instead; `colored_dots`, keep
the residue color behind dots; `mark_references`, `reference_fill`, `reference_border_color`,
`reference_border_width`, a box around reference rows; `show_consensus`;
`consensus_threshold` in percent: the most common residue of a column is the consensus when at
least that share of sequences has it, otherwise `-`; `ignore_gaps`, count only sequences without a
gap there; `show_conservation`, a graph of that share per column; `conservation_colors`, green
above 95 %, orange above 30 %, red below.

## Errors

When a dataset cannot be read, Biloba says where:

- `Line 2, column 8: ...`: the file is not valid TOML at that spot (often a text value without
  quotes).
- `Line 9: node_size "big" for B must be a number above 0`: a cell of the table has a value the
  column does not accept. The line number counts from the top of the file.
- `[[dataset.node]] name must be text in quotes`, `[[dataset.node]] sep must be text`: a setting has
  the wrong kind of value.

## Older dataset files

Older Biloba versions wrote the header row as `#id ...`. Datasets inside projects are upgraded when
the project is opened; a dataset file with such a header is refused with a message saying to remove
the `#`. Files in the older `[<type>.config.<section>]` / `[<type>.data]` layout are not read.
