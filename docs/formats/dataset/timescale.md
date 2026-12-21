(dataset-timescale)=

# Timescale

`[[dataset.timescale]]`

Named intervals of the time axis, such as geological periods, drawn as colored bands beside the axis or behind the tree. Drawn only while the time axis is shown (Time Tree section), and not in the unrooted layout.

![Timescale](../../_static/datasets/timescale.svg)

Start and end are compared with the time axis as it is shown, so the same dataset fits a tree whose ages are scaled to Ma in the Time Tree section; rows outside the axis are not drawn. The bands are drawn with the time axis, so turn the axis on to see them.

The Time Tree section makes such a dataset from the International Chronostratigraphic Chart of the International Commission on Stratigraphy (ICS, CC BY 4.0): choose the ranks (eon, era, period, epoch, age) and click Add as dataset. The ages must be ages before present in Ma (set Unit to Ma). It keeps the intervals that reach into the tree's ages, with the chart's colors and codes as `short_label`, the coarsest rank farthest from the tree.

## Settings

| Setting | Meaning |
|---|---|
| `position` | below or above: rows beside the time axis, under or over a rectangular tree (the axis moves past them) and along the axis in the opening of a circular one. behind: the intervals of the highest level (the finest division, such as periods) as columns behind the whole tree (rings in the circular layout). Default below. |
| `band_height` | Height of one row, in pixels. Default 14. |
| `level_gap` | Space between rows, in pixels. Default 0. |
| `opacity` | Opacity of the bands, 0 to 1. Default 1. |
| `border_width` | Outline width of the rows, in pixels; 0 draws none. Default 0.5. |
| `border_color` | Outline color. Default #ffffff. |
| `show_labels` | true writes each interval's name in its band, or its short_label when the name does not fit, or nothing when neither fits. Default true. |
| `label_font_size` | Text size. Default 9. |
| `label_color` | Text color, or auto: black or white, whichever reads better on the band. Default auto. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

The id, start and end columns are required; the others are optional.

| Column | Meaning |
|---|---|
| `id` | Name of the interval, such as Cretaceous. Rows name intervals, not leaves. |
| `start` | Where the interval begins, in the units of the time axis as shown (for example Ma after the Time Tree section's scale). |
| `end` | Where it ends. Either of start and end may be the older one. |
| `color` | Band color. Default #d9d9d9. |
| `short_label` | Shorter name, written when the id does not fit, such as K. |
| `level` | Row, a whole number: 1 is the row farthest from the tree, higher levels lie closer to it (for example 1 for eras, 2 for periods). Default 1. |

## Example file `timescale.toml`

```toml
[[dataset.timescale]]
name = "Cenozoic periods"
band_height = 16
sep = "\t"
data = """
id	start	end	color	short_label	level
Cenozoic	66	0	#F2F91D	Cz	1
Paleogene	66	23.04	#FD9A52	Pg	2
Neogene	23.04	2.58	#FFE619	N	2
Quaternary	2.58	0	#F9F97F	Q	2
"""
```
