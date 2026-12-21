(dataset-branch)=

# Branch style

`[[dataset.branch]]`

Color, dash or thicken branches, for example to mark a lineage. Also sets how a collapsed clade's triangle looks.

![Branch style](../../_static/datasets/branch.svg)

The branch dialog on the canvas, and the triangle colors of the collapsed-clade dialog, write into a `branch` dataset named `Manual branch styles`. A row with only the `triangle_*` columns styles no branch.

## Settings

| Setting | Meaning |
|---|---|
| `color` | Branch color. Used by every row that leaves its own empty. |
| `line_style` | solid, dashed or dotted. Used by every row that leaves its own empty. |
| `width` | Line width as a multiple of the tree's branch width (2 = twice as thick). Used by every row that leaves its own empty. |
| `scope` | node (only the branch leading to that node) or clade (that branch and every branch below it). Used by every row that leaves its own empty. Default node. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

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

## Example file `branch.toml`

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
