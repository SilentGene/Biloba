(dataset-node)=

# Node symbol

`[[dataset.node]]`

Draw a symbol on leaves or internal nodes, for example to mark important genomes or well-supported clades.

![Node symbol](../../_static/datasets/node.svg)

The node dialogs on the canvas write symbols and the look of clade names into a `node` dataset named `Manual node symbols`, one row per node and scope; their rows win over the style rules. A row with only the `label_*` columns draws no symbol.

## Settings

| Setting | Meaning |
|---|---|
| `node_size` | Symbol size, a number above 0. Used by every row that leaves its own empty. |
| `shape` | Circle, Triangle, Star or Rectangle. Used by every row that leaves its own empty. |
| `fill` | Fill color. Used by every row that leaves its own empty. |
| `border_color` | Border color. Used by every row that leaves its own empty. |
| `border_width` | Border width, 0 or more. Used by every row that leaves its own empty. |
| `scope` | node (only that node) or clade (that node and every node below it). Used by every row that leaves its own empty. Default node. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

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

## Example file `node.toml`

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
