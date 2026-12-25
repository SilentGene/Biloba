(dataset-gene-order)=

# Gene order

`[[dataset.gene_order]]`

The gene cluster of each leaf as a row of arrows at their positions in the genome, lined up by a gene of your choice (rectangular layout only). For comparing operons and other gene clusters.

![Gene order](../../_static/datasets/gene_order.svg)

All rows are drawn at one scale, so lengths can be compared between leaves. Genes that overlap are drawn over each other where they are, or one above the other with `split_overlaps`. A leaf has one cluster: genes on different contigs have no common positions and cannot share a row.

Colors, from strongest to weakest: the `color` column of a row, `gene_colors`, the palette. To explain the colors, make a legend from the dataset: it lists every gene name.

## Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `anchor` | Name of the gene the clusters are lined up by. A cluster without direction is turned so this gene points right; leaves without the gene start at the left of the track. With several copies, the first in the table counts. Default: none, every cluster starts at the left. |
| `shape` | block_arrow (a rectangle with an arrow head), arrow (a thin shaft with a wide head), swallowtail (a block arrow with a notched tail), triangle (an isosceles triangle) or rectangle. All but rectangle point the way the gene is read. Default block_arrow. |
| `gene_colors` | Colors by gene name, as an inline table: { nifH = "#d94432", nifD = "#3957a1" }. Genes not listed get a color from the palette, in the order they first appear. |
| `track_width` | Width of the track in pixels; the longest row fills it and all rows share its scale. Default 400. |
| `height_factor` | Height of the genes relative to the leaf spacing (a spacing above 40 pixels counts as 40); never higher than the spacing. Default 0.6. |
| `split_overlaps` | true draws genes that overlap one above the other, each lower, instead of over each other. Genes that overlap none keep their full height. Default false. |
| `border_width` | Outline width of the genes in pixels; 0 draws none. Default 0.5. |
| `border_color` | Outline color of the genes. Default #000000. |
| `show_midline` | true draws a line through the middle of each cluster. Default true. |
| `midline_color` | Color of that line. Default #808080. |
| `midline_width` | Width of that line in pixels. Default 1. |
| `show_axis` | true draws an x axis under each cluster with its positions in the genome; they count down when the cluster is turned round. Default false. |
| `axis_font_size` | Size of the axis numbers; made smaller when a row is too low. Default 7. |
| `show_scale` | true draws one scale bar for all rows below the last leaf, along the whole track. Default true. |
| `show_labels` | true writes the gene names in the genes, where they fit. Default true. |
| `label_font_size` | Largest size of the gene names. Default 9. |
| `label_color` | Color of the gene names when label_color_auto is off. Default #000000. |
| `label_color_auto` | true picks black or white text so it stands out on the gene. Default true. |
| `sep` | Column separator: '\s' (any spaces and tabs), "\t", "," or ";". Default '\s'. |

## Data format

One row per gene; all rows of a leaf make its cluster. The direction and color columns are optional, the others are required. Use tabs between columns, so empty cells keep their place.

| Column | Meaning |
|---|---|
| `id` | Leaf name, repeated for every gene of the leaf. |
| `gene` | Gene name. Genes of one name share a color. |
| `start` | First base of the gene in its genome or contig. |
| `end` | Last base. Either of start and end may be the larger one; only strand says which way the gene points. |
| `strand` | forward or reverse; 1 and -1, or + and -, also work. |
| `direction` | 1 draws the leaf's whole cluster as it is, -1 turns it round, for clusters on the reverse strand. One row of the leaf is enough. When empty: 1, or whichever makes the anchor gene point right. |
| `color` | Color of this gene only, instead of its name's color. |

## Example file `gene_order.toml`

```toml
[[dataset.gene_order]]
name = "nif cluster"
anchor = "nifH"
gene_colors = { nifH = "#d62728", nifD = "#1f77b4", nifK = "#2ca02c" }
sep = "\t"
data = """
id	gene	start	end	strand	direction	color
GCA_001234	nifH	1200	2080	forward
GCA_001234	nifD	2190	3640	forward
GCA_001234	nifK	3700	5260	forward
GCA_005678	nifK	48100	49650	reverse	-1
GCA_005678	nifD	49720	51170	reverse
GCA_005678	nifH	51300	52180	reverse		#ff9896
"""
```
