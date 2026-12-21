(dataset-leaf-label)=

# Leaf label

`[[dataset.leaf_label]]`

Change how tip labels look: color, background, size, bold/italic, or replace the text.

![Leaf label](../../_static/datasets/leaf_label.svg)

## Settings

| Setting | Meaning |
|---|---|
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `font_size` | Label size, a number above 0. |
| `font_style` | Normal, Bold, Italic or Bold-Italic. |
| `font_color` | Text color, e.g. #d62728. |
| `background_color` | Color behind the label. |
| `new_label` | Text shown instead of the tip name. |

## Example file `leaf_label.toml`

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
