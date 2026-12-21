(dataset-colored-strip)=

# Colored strip

`[[dataset.colored_strip]]`

A strip, line or bracket beside the leaf labels marking groups of leaves (habitat, taxonomy, cluster), with optional text.

![Colored strip](../../_static/datasets/colored_strip.svg)

## Settings

| Setting | Meaning |
|---|---|
| `strip_style` | Shape: box, line, square bracket, extended square bracket or curly bracket. Default box. |
| `start_position` | outside: a strip covers the whole rows of its first and last leaves; middle: it runs from the center of the first leaf to the center of the last. Default outside. |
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
| `label_offset_x` | Moves the text right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `label_offset_y` | Moves the text down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `show_name` | true writes the dataset's name before the first leaf, like a bar chart's name. Default false. |
| `name_font_size` | Size of the name. Default 10. |
| `name_color` | Color of the name. Default #000000. |
| `name_rotation` | Degrees the text is turned clockwise: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `name_offset_x` | Moves the name right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `name_offset_y` | Moves the name down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `strip_label` | Text written by the strip. |
| `color` | Strip color. |
| `strip_style, strip_width, …` | Any setting above can also be given per row as a column. |

## Example file `colored_strip.toml`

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
