(dataset-bar)=

# Bar chart

`[[dataset.bar]]`

Bars beside the leaves, one bar (or bar segment) per column, for values such as genome size or quality.

![Bar chart](../../_static/datasets/bar.svg)

## Settings

| Setting | Meaning |
|---|---|
| `bar_style` | How the columns are combined: stacked (one bar of segments), grouped (thinner bars side by side), percent-stacked (segments as shares of the row's total) or faceted (one chart per column, next to each other). Default stacked. |
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `background_color` | Color drawn behind the chart. Default: none. |
| `height_factor` | Height of the longest bar (its length along the value axis, the size of one chart) as a multiple of the automatic height, which follows the gap between tracks. Default 1. |
| `width_factor` | Bar width (its thickness) relative to the leaf spacing. Default 1. |
| `border_width` | Bar outline width in pixels; 0 draws none. Default 0. |
| `border_color` | Bar outline color, also used for the baseline. Default #000000. |
| `show_baseline` | true draws a light line along the base of the bars. Default true. |
| `show_y_axis` | true draws the value axis in black below the last leaf (in the circular layout, along the radius after the last leaf), with short ticks at round values and the values beside them (in percent for percent-stacked; one axis per chart when faceted). The numbers use label_font_size. Default false. |
| `y_axis_position` | Where show_y_axis draws the axis: bottom (below the last leaf; in the circular layout, after the last leaf) or top (above the first leaf, under the chart's title; in the circular layout, before the first leaf, and the title moves to the other side of the gap). Default bottom. |
| `show_grid` | true draws gray grid lines across the chart at the axis ticks: straight lines in the rectangular layout, arcs (rings when the leaves go all around) in the circular layout. Default false. |
| `color_palette` | Colors of the columns, in order, as a list: ["#1f77b4", "#ff7f0e"]. Default: blue, orange, green, red. |
| `show_values` | true writes each value on its bar. Default false. |
| `value_font_size` | Size of the values. Default 10. |
| `value_color` | Color of the values (when value_color_auto is off, or the value is outside the bar). Default #000000. |
| `value_color_auto` | true picks black or white text so it stands out on the bar. Default true. |
| `value_position` | inside-top, inside-center, inside-bottom, outside-top or outside-bottom (top is the end of the bar, bottom its base). Default inside-center. |
| `value_rotation` | Rotation of the values in degrees. Default 0. |
| `value_offset_x` | Moves the values right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `value_offset_y` | Moves the values down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `round_values` | Number of decimals shown. Default: not rounded. |
| `show_labels` | true writes the chart's title (the dataset name, or each column name when faceted) above the track. Default true. |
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
| *any other column* | One bar series; cells are numbers. |

## Example file `bar.toml`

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
