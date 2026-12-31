# Command line and HPC

Biloba can draw trees from the command line, without its window: for scripts, workflows, and servers such as HPC clusters. The drawing is made by the app's own code, so it looks as in the app, and everything can be saved as a project to finish in the app.

```bash
biloba render tree.nwk --reroot midpoint --heatmap abundance.csv -o tree.pdf
```

`biloba` stands for one of these:

- on a computer with the Biloba source folder, after `npm install` there: `node /path/to/Biloba/cli/biloba.js`. Images are drawn in a hidden Microsoft Edge, Google Chrome or Chromium that is already installed;
- on a cluster: `apptainer run biloba.sif`, see [On an HPC cluster](#on-an-hpc-cluster).

## Options

The input is a tree file (Newick, Nexus, PhyloXML, NeXML) or a Biloba project (`.toml`).

| Option | What it does |
|---|---|
| `-o FILE` | Writes a file, by its extension: `.svg`, `.png`, `.jpg` or `.pdf` (the drawing), `.toml` (a project), `.nwk` or `.nex` (the tree). Can be given several times. An existing file is replaced. |
| `--width PX` | The width of PNG and JPG images, 200 to 4000 pixels. Default 3000. |
| `--canvas WIDTHxHEIGHT` | The size of the canvas the tree is fitted to, 200 to 5000 pixels each way. Default 1400x1000. See [Canvas size](#canvas-size). |
| `--reroot HOW` | Reroots the tree: `midpoint`, `minvar`, `mad`, or at a node: a leaf name, or `"leaf 1\|leaf 2"` for the clade of two leaves. |
| `--clade NODE` | Goes on with one clade of the tree only, with the datasets and styles: `"leaf 1\|leaf 2"` for the clade of two leaves, or a clade name. |
| `--set KEY=VALUE` | Changes a view setting, such as `layout=radial`. [Project files](../formats/project.md) lists them all. |
| `--dataset FILE` | Adds a dataset file (`.toml`), see [Dataset files](../formats/dataset/index.md). |
| `--heatmap FILE`, `--bar FILE`, … | Adds a plain table as a dataset, see below. |
| `--steps FILE` | Makes any other edits, see below. |

The edits are made in the order they are given. The paths of the written files are printed; warnings, such as table rows that match no leaf, go to the error output. When something is wrong, the program ends with exit code 1.

## Canvas size

Legends and notes keep their place on the canvas, in pixels, whatever the size of the tree. The canvas is what the app's window shows between the side panels. When a project was arranged in a window of another size, legends or notes can end up on the tree or far away from it. Try another size then:

```bash
biloba render project.toml --canvas 1800x1200 -o tree.pdf
```

- Legends or notes cover the tree: make the canvas larger, above all wider when the legends stand beside the tree.
- Legends and notes look too small, or the notes are far below the tree: make it smaller.

The canvas size does not change how many pixels wide a PNG or JPG image is; `--width` does.

## Tables as datasets

A table can be added without writing a dataset file: name the dataset type as the option.

```bash
biloba render tree.nwk --heatmap abundance.csv --colored_strip groups.tsv -o tree.svg
```

The first row holds the column names, one of them `id` with the leaf names. The other columns are those of the dataset type, for example `color` and `strip_label` for a colored strip. Files ending in `.csv` are split at commas, `.tsv` and `.tab` at tabs, all others at spaces. The options are `--leaf_label`, `--node`, `--branch`, `--colored_range`, `--colored_strip`, `--heatmap`, `--bar`, `--binary`, `--gene_order`, `--timescale`, and `--MSA` for an aligned FASTA file.

The dataset gets the default settings of its type. To change them, use a dataset file, or save a project (`-o tree.toml`), adjust it in the app, and draw that project.

## Other edits

`--steps` takes a JSON file with a list of edits: the tools of the [AI connection](mcp.md), with the same names and arguments. File paths are relative to the folder the program is started in.

```json
[
  { "command": "collapse", "args": { "nodes": ["Leaf_A|Leaf_B"] } },
  { "command": "style_nodes", "args": { "targets": ["Leaf_C|Leaf_D"], "scope": "clade", "branch": { "color": "red", "width": 3 } } }
]
```

## On an HPC cluster

Clusters rarely have a browser, so Biloba comes with the recipe for an [Apptainer](https://apptainer.org) (formerly Singularity) image that holds the program, Chromium and fonts. It needs neither administrator rights nor a display.

Build it once, on a computer with internet access, usually a login node:

```bash
git clone https://github.com/SilentGene/Biloba.git
cd Biloba
apptainer build biloba.sif cli/biloba.def
```

The image file `biloba.sif` can then be copied anywhere and used in jobs:

```bash
apptainer run biloba.sif render tree.nwk -o tree.pdf
```

Apptainer shows the container your home folder and the folder you are in. Files elsewhere have to be made available with `--bind`:

```bash
apptainer run --bind /scratch/project biloba.sif render /scratch/project/tree.nwk -o tree.pdf
```

If the error says `No usable sandbox`, the cluster does not let Chromium set up its own isolation inside a container. `BILOBA_NO_SANDBOX=1` switches that isolation off. The browser opens nothing but Biloba's own page, but tree files and tables from people you do not trust are then drawn without that protection:

```bash
BILOBA_NO_SANDBOX=1 apptainer run biloba.sif render tree.nwk -o tree.pdf
```

## Limits

- In PDF files, Chinese, Japanese and Korean characters become `?`; use SVG or PNG for such names. The desktop app writes them to PDF.
- In the circular and unrooted layouts, above 5,000 leaves only every n-th leaf label is drawn, as in the app. `--set sample_tip_labels=false` draws all of them.
