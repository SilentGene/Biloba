(dataset-colored-range)=

# Colored range

`[[dataset.colored_range]]`

Shade the area behind a clade and optionally write its name, to show groups such as orders or families.

![Colored range](../../_static/datasets/colored_range.svg)

## Settings

| Setting | Meaning |
|---|---|
| `scope` | Where ranges are drawn: Label (behind the leaf labels), Clade (the clade's branches and labels) or Full (out to the edge of the tracks). Default Clade. |
| `color` | Range color. Default #d79a27. |
| `fill_opacity` | Opacity of the fill, 0 to 1. Default 0.16. |
| `border_opacity` | Opacity of the outline, 0 to 1. Default 0.42. |
| `border_width` | Outline width in pixels. Default 0.8. |
| `show_border` | false draws no outline. Default true. |
| `border_color` | Outline color. Default: the range's color. |
| `rounded_corner` | true rounds the corners. Default true. |
| `gradient` | true fades the fill from 10% of fill_opacity on the root side to all of it on the leaf side. Default false. |
| `show_label` | true writes the range's name (range_label, else the id). Default true. |
| `label_font_size` | Size of the name. Default 10. |
| `rotate_label` | true writes the name along the outer edge of the range instead of across it. Default false. |
| `label_offset_x` | Moves the name right, in pixels (in the circular layout: outward along the radius); negative values go the other way. Default 0. |
| `label_offset_y` | Moves the name down, in pixels (in the circular layout: round the circle in the order of the leaves); negative values go the other way. Default 0. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

All columns are optional except id.

| Column | Meaning |
|---|---|
| `range_label` | Name written on the range (defaults to the id). |
| `scope` | Label (behind the leaf labels), Clade (the clade's branches and labels) or Full (out to the edge of the tracks). |
| `color` | Range color. |
| `fill_opacity / border_opacity` | 0 to 1. |
| `border_width` | Outline width. |
| `show_border / border_color` | Whether to draw the outline, and its color (default: the range's color). |
| `rounded_corner / gradient` | TRUE or FALSE. |
| `show_label / label_font_size / rotate_label / label_offset_x / label_offset_y` | Whether and how the name is written. |
| *empty cell* | Uses the setting of the same name above (or its default). |

## Example file `colored_range.toml`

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
