(dataset-heatmap)=

# Heatmap

`[[dataset.heatmap]]`

A grid of colored cells beside the leaves, one column per sample or variable, colored by value.

![Heatmap](../../_static/datasets/heatmap.svg)

## Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `attach_to_labels` | true draws the track right behind each leaf label instead of in the aligned column after the longest label (rectangular layout only; no column names or background). Default false. |
| `background_color` | Color drawn behind the whole heatmap. Default: none. |
| `show_values` | true writes each value in its cell. Default false. |
| `round_values` | Number of decimals shown. Default: not rounded. |
| `values_sci_notation` | true writes values in scientific notation (1.2e+3). Default false. |
| `value_auto_color` | true picks black or white value text so it stands out on the cell; false uses the leaf label color. Default true. |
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
| `colname_position` | top (above the first leaf) or bottom (below the last leaf). Default top. |
| `colname_rotation` | Degrees the text is turned clockwise: at 0 it stands upright along the column reading upwards (rectangular layout) or runs along the ring (circular layout); 90 lays it flat. Default 0. |
| `colname_distance` | Space between the names and the heatmap, in pixels. Default 8. |
| `colname_offset_x` | Moves the names right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `colname_offset_y` | Moves the names down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `id` | Leaf name. |
| *any other column* | One heatmap column; cells are numbers. Anything that is not a number (empty, NA) is drawn as missing. |

## Example file `heatmap.toml`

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
