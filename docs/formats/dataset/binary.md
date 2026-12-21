(dataset-binary)=

# Binary (presence/absence)

`[[dataset.binary]]`

One symbol per trait beside each leaf: filled when present, outlined when absent, left out when unknown. Good for genes or traits.

![Binary (presence/absence)](../../_static/datasets/binary.svg)

## Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `attach_to_labels` | true draws the track right behind each leaf label instead of in the aligned column after the longest label (rectangular layout only; no column names or background). Default false. |
| `shape` | Symbol of each column, as a list used in turn: ["circle", "star"]. square, circle, star, triangle-up, triangle-down, triangle-left, triangle-right, checkmark, cross, arrow-up, arrow-down, arrow-left or arrow-right. In the circular layout each symbol turns with its leaf, so right means outward. Default square. |
| `size_factor` | Symbol size relative to the leaf spacing. Default 1. |
| `spacing_factor` | Gap between symbols, relative to the symbol size. Default 0.2. |
| `border_width` | Symbol outline width in pixels. Default 1. |
| `color_palette` | Colors of the columns, in order, as a list. Default: #f8766d, #d89000, #39b600, #00bfc4. |
| `show_labels` | true writes the column names above the track. Default true. |
| `label_font_size` | Text size. Default 10. |
| `label_color` | Text color. Default #000000. |
| `label_rotation` | Degrees the text is turned clockwise: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `label_offset_x` | Moves the text right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `label_offset_y` | Moves the text down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `id` | Leaf name. |
| *any other column* | One trait: 1 = filled symbol, 0 = outline, -1 = no symbol. |

## Example file `binary.toml`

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
