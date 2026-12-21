(dataset-msa)=

# Sequence alignment

`[[dataset.MSA]]`

A multiple sequence alignment beside the leaves, residues colored by scheme, with a consensus row, a conservation graph and a position ruler (rectangular layout only).

![Sequence alignment](../../_static/datasets/MSA.svg)

`data` holds aligned sequences in FASTA form instead of a table, so there is no `sep`. A line starting with `>` names a sequence (a leaf name); the lines up to the next `>` are its residues, spaces dropped. `-`, `.` and `~` are gaps. Lines starting with `#` are ignored. All sequences must be equally long, and a name may appear once.

Drawn only in the rectangular layout. The consensus and conservation count every sequence of the dataset, whether a leaf matches it or not; a project keeps them all.

## Settings

| Setting | Meaning |
|---|---|
| `margin_left` | Empty space before the track, in multiples of the gap between tracks (for example 0.5). Default 0. |
| `color_scheme` | Residue colors: auto (nucleotide for DNA/RNA, else clustal), none, clustal, zappo, taylor, hydrophobicity, helix, strand, turn, buried, nucleotide or custom. Default auto. |
| `custom_colors` | Colors for color_scheme = "custom", as an inline table: { A = "#d2d0c9", G = "#746f69" }. |
| `start_position` | First position shown, counting from 1. Default 1. |
| `end_position` | Last position shown. Default: at most 1000 positions. |
| `size_factor` | Letter size relative to the leaf spacing (0.1 to 4); also sets the column width. Default 1. |
| `show_residues` | true writes the residue letters. Default true. |
| `show_ruler` | true draws a position ruler above the leaves. Default true. |
| `inverse_gaps` | true draws gaps as dark cells. Default false. |
| `highlight` | none, consensus or reference: residues that differ from the consensus, or from the closest reference sequence above them, are shown as dots. Default none. |
| `references` | Names of the reference sequences, as a list: ["GCA_001234"]. |
| `highlight_disagreements` | true dots the residues that agree instead. Default false. |
| `colored_dots` | true keeps the residue color behind dots. Default true. |
| `mark_references` | true draws a box around reference rows. Default false. |
| `reference_fill` | Fill color of that box. Default #ff0000. |
| `reference_border_color` | Outline color of that box. Default #ff0000. |
| `reference_border_width` | Outline width of that box, in pixels. Default 1. |
| `show_consensus` | true draws a consensus row below the leaves. Default true. |
| `consensus_threshold` | Percent of sequences that must share a column's most common residue for it to be the consensus (else -). Default 50. |
| `ignore_gaps` | true counts only sequences without a gap in that column. Default false. |
| `show_conservation` | true draws a graph of that share per column. Default true. |
| `conservation_colors` | true colors the graph: green above 95 %, orange above 30 %, red below. Default false. |

## Data format

| Column | Meaning |
|---|---|
| `>name` | Starts a sequence; the name is a leaf name (upper/lower case does not matter, and a name with spaces also matches by its first word). |
| *residue lines* | The aligned sequence, on as many lines as needed; spaces are dropped, - and . are gaps. All sequences must be equally long. |

## Example file `MSA.toml`

```toml
[[dataset.MSA]]
name = "McrA alignment"
color_scheme = "clustal"
highlight = "consensus"
data = """
>GCA_001234
MADKLFINALKKKFEESPEEKY
>GCA_005678
MADKLFLNALKKKFAEDP-EKY
"""
```
