# Biloba dataset files

A dataset adds information to the open tree: it colors or renames leaf labels, marks nodes with symbols, shades clades, or draws tracks of data beside the leaves (strips, heatmaps, bar charts, presence/absence symbols).

Dataset files are [TOML](https://toml.io) text files (`.toml`) and can be written by hand or with any spreadsheet plus a text editor. Each dataset's rows name leaves or clades of the tree; Biloba matches them by leaf name and draws the dataset. Rows that match nothing are listed after loading, so you can see what did not fit. `examples/datasets/` has one example for every type.

The same explanations are in the app under Preferences → Dataset guide.

## Using a dataset

1. Open a tree first.
2. Drag a dataset file onto the window, or click + next to Datasets in the left sidebar and choose "Import dataset file…" in the window that opens. The same window starts an empty dataset of the type you pick.
3. The dataset appears in the Datasets list. Click it to open a window with its settings, hide it with its eye button, or drag to reorder the tracks.
4. To change the rows, edit the table below the settings in the dataset's window: a table like a spreadsheet, whose edits show on the tree at once, which takes rows pasted from Excel and marks values Biloba cannot read. To change the file itself, choose "Edit Dataset TOML manually"; errors point at the line to fix.
5. Datasets are saved inside the project file, so they come back when you open the project.

## Supported datasets

| Looks like | Dataset | What it does |
|---|---|---|
| ![Leaf label](../../_static/datasets/leaf_label.svg) | [Leaf label](leaf-label.md) | Change how leaf labels look: color, background, size, bold/italic, or replace the text. |
| ![Node symbol](../../_static/datasets/node.svg) | [Node symbol](node.md) | Draw a symbol on leaves or internal nodes, for example to mark important genomes or well-supported clades. |
| ![Branch style](../../_static/datasets/branch.svg) | [Branch style](branch.md) | Color, dash or thicken branches, for example to mark a lineage. Also sets how a collapsed clade's triangle looks. |
| ![Colored range](../../_static/datasets/colored_range.svg) | [Colored range](colored-range.md) | Shade the area behind a clade and optionally write its name, to show groups such as orders or families. |
| ![Colored strip](../../_static/datasets/colored_strip.svg) | [Colored strip](colored-strip.md) | A strip, line or bracket beside the leaf labels marking groups of leaves (habitat, taxonomy, cluster), with optional text. |
| ![Heatmap](../../_static/datasets/heatmap.svg) | [Heatmap](heatmap.md) | A grid of colored cells beside the leaves, one column per sample or variable, colored by value. |
| ![Bar chart](../../_static/datasets/bar.svg) | [Bar chart](bar.md) | Bars beside the leaves, one bar (or bar segment) per column, for values such as genome size or quality. |
| ![Binary](../../_static/datasets/binary.svg) | [Binary](binary.md) | One symbol per trait beside each leaf: filled when present, outlined when absent, left out when unknown. Good for genes or traits. |
| ![Gene order](../../_static/datasets/gene_order.svg) | [Gene order](gene-order.md) | The gene cluster of each leaf as a row of arrows at their positions in the genome, lined up by a gene of your choice (rectangular layout only). For comparing operons and other gene clusters. |
| ![Sequence alignment](../../_static/datasets/MSA.svg) | [Sequence alignment](msa.md) | A multiple sequence alignment beside the leaves, residues colored by scheme, with a consensus row, a conservation graph and a position ruler (rectangular layout only). |
| ![Timescale](../../_static/datasets/timescale.svg) | [Timescale](timescale.md) | Named intervals of the time axis, such as geological periods, drawn as colored bands beside the axis or behind the tree. Drawn only while the time axis is shown (Time Tree section), and not in the unrooted layout. |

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
| *settings* | Optional, all directly in the table as `key = value`. Settings left out use Biloba's defaults. The page of each type lists all of its settings with their defaults. |
| `sep` | The column separator: `'\s'` for any run of spaces and tabs (also used if `sep` is left out), `"\t"` (tab), `","` or `";"`. Write `'\s'` in single quotes: in `"..."` a backslash starts an escape, and `"\s"` is not valid TOML. With `'\s'` a cell cannot contain spaces; use `"\t"` for such tables. |
| `data` | Required: the table, as a multi-line text block. |

The first line of the table that does not start with `#` is the header and must have an `id` column (`id`, `ID` or `Id`); the other columns depend on the type. Every line starting with `#` is ignored, and so are empty lines. An empty cell means "not set": the row keeps the default for that column.

One file may hold several datasets, of the same or different types, one `[[dataset.<type>]]` table after the other; opening it adds each of them, in file order. A Biloba project stores its datasets the same way.

The file must be valid TOML. Text values go in quotes (`name = "Nodes"`, not `name = Nodes`); numbers and `true`/`false` do not. Inside `"""..."""` a backslash starts an escape as in any TOML text (`\t` is a tab, `\\` is one backslash). If the table holds backslashes that should stay as they are, such as Windows paths, write it between `'''` and `'''` instead: nothing inside is changed. Biloba does this itself when it saves such a table.

## How rows find leaves

The id column says which leaves or nodes a row is about. What it may contain depends on the dataset type:

| id | Means | Used by |
|---|---|---|
| `GCA_001234` | The leaf with this name (upper/lower case does not matter for heatmap, bar, binary and gene order). | All types but timescale |
| `LeafA\|LeafB` | The clade whose closest common ancestor joins the two leaves. Leaf label and colored strip use all leaves in it; node, branch and colored range use the ancestor node. | Leaf label, node, branch, colored range, colored strip |
| `CONTAINS==GCA` | Every leaf whose name contains GCA. | Leaf label, node, branch, colored range, colored strip |
| `NOT_CONTAINS==GCA` | Every leaf whose name does not contain GCA. | Leaf label, node, branch, colored range, colored strip |
| `STARTS_WITH==GCA / ENDS_WITH==_ref` | Every leaf whose name starts / ends with the text. | Leaf label, node, branch, colored range, colored strip |
| `EQUALS==GCA_001234` | The leaf named exactly so. | Leaf label, node, branch, colored range, colored strip |
| `REGEX==^GC[AF]_[0-9]+` | Every leaf whose name matches the regular expression (JavaScript syntax). | Leaf label, node, branch, colored range, colored strip |
| `CONTAINS_I==ref` | _I before == ignores upper/lower case (works with every pattern above). Patterns compare with the names in the tree file, not with changed labels. | Leaf label, node, branch, colored range, colored strip |
| `n-150` | Biloba's own number for a node (leaf label and colored strip use the leaves below it). Only fits the exact same tree text; prefer LeafA\|LeafB. | Leaf label, node, branch, colored range, colored strip |

Heatmap, bar, binary, gene order and sequence alignment rows must name a single leaf exactly. Timescale rows name intervals of the time axis, not leaves.

Patterns (`CONTAINS==` to `REGEX==`) compare with the leaf names in the tree file, not with labels changed by `new_label`. An empty pattern text or an invalid regular expression matches nothing. Leaf labels and strips use every leaf in a clade; node symbols, branch styles and ranges use the clade's node.

(style-rules)=
## Style rules

The Style Editor button at the right end of the toolbar edits rules such as "every leaf whose name contains `Ref`: bold, red, star symbol". They are kept as two ordinary datasets, saved with the project: the label styles as a `leaf_label` dataset named `Label style rules`, the symbols as a `node` dataset named `Symbol style rules`, one row per rule with the rule's pattern as `id`. Like all datasets they are matched again whenever the tree changes (other trees of the file, rerooting, pruning), and a rule matching no leaf is kept.

Lower rows win over higher ones. Styles set on one leaf by hand win over rules, and rules win over other datasets.

## Errors

When a dataset cannot be read, Biloba says where:

- `Line 2, column 8: ...`: the file is not valid TOML at that spot (often a text value without quotes).
- `Line 9: node_size "big" for B must be a number above 0`: a cell of the table has a value the column does not accept. The line number counts from the top of the file.
- `[[dataset.node]] name must be text in quotes`, `[[dataset.node]] sep must be text`: a setting has the wrong kind of value.

```{toctree}
:maxdepth: 1
:hidden:

leaf-label
node
branch
colored-range
colored-strip
heatmap
bar
binary
gene-order
msa
timescale
time-trees
```
