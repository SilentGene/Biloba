"""Build examples/showcase/showcase.toml from GTDB (bacteria, bac120 tree).

About 400 species representatives are sampled from the GTDB bac120 tree, the tree is pruned to them
(single-child nodes merged, branch lengths added), and the genomes' GTDB metadata become datasets:
phylum branch colours, genus ranges, genome quality symbols, completeness and contamination
heatmaps, genome size bars and binary traits (type material, 16S rRNA gene found).

Inputs (from https://data.gtdb.ecogenomic.org/releases/latest/):
  bac120.tree                 the tree (gunzipped)
  bac120_reps_metadata.tsv    bac120_metadata.tsv.gz, rows of species representatives only, any columns

Run: python examples/showcase/make_showcase.py <folder with the two files> [GTDB release name]
"""
import csv
import math
import random
import sys
from collections import defaultdict
from pathlib import Path

SOURCE = Path(sys.argv[1] if len(sys.argv) > 1 else "_ref/gtdb_r232")
RELEASE = sys.argv[2] if len(sys.argv) > 2 else "R232"
OUT = Path(__file__).with_name("showcase.toml")
random.seed(232)

# ---- phyla, colours and how many tips each gets ------------------------------------------------
MAJOR = [  # (phylum, colour, tips)
    ("Pseudomonadota", "#8cc63f", 56), ("Bacillota", "#ef6f5a", 42), ("Actinomycetota", "#6fb7e8", 40),
    ("Bacteroidota", "#f6b52e", 38), ("Patescibacteriota", "#c9a6e4", 24), ("Acidobacteriota", "#b5651d", 20),
    ("Chloroflexota", "#1b2a7a", 20), ("Planctomycetota", "#f49ac2", 17), ("Verrucomicrobiota", "#2c8c7a", 16),
    ("Desulfobacterota", "#8c6bb1", 16), ("Bacillota_I", "#f4a582", 14), ("Cyanobacteriota", "#8b1a1a", 15),
    ("Gemmatimonadota", "#c7c400", 10), ("Spirochaetota", "#1e7b34", 10), ("Myxococcota_A", "#d4479a", 9),
    ("Campylobacterota", "#4a7bd0", 10),
]
MINOR = [
    ("Deinococcota", "#e8141b", 4), ("Chlamydiota", "#7a1c7a", 4), ("Fusobacteriota", "#ffb6c1", 3),
    ("Thermotogota", "#7b68ee", 3), ("Aquificota", "#00a6a6", 3), ("Nitrospirota", "#5d4037", 3),
]
OTHER_COLOR = "#9e9e9e"
OTHER_COUNT = 20

QUALITY = {  # class: shape, fill, size
    "Complete": ("Star", "#ffcc00", 7.5),
    "HQ": ("Circle", "#1f5fa8", 4.5),
    "MQ": ("Circle", "#8ec3e6", 4.5),
    "LQ": ("Triangle", "#d6402b", 5.5),
}


# ---- metadata ---------------------------------------------------------------------------------------
def read_metadata():
    rows = {}
    with open(SOURCE / "bac120_reps_metadata.tsv", encoding="utf8", newline="") as handle:
        for row in csv.DictReader(handle, delimiter="\t"):
            ranks = [part[3:] for part in row["gtdb_taxonomy"].split(";")]
            row["phylum"], row["genus"], row["species"] = ranks[1], ranks[5], ranks[6]
            row["type"] = row["gtdb_type_designation_ncbi_taxa"] != "not type material"
            rows[row["accession"]] = row
    return rows


def quality(row):
    if row["ncbi_assembly_level"] == "Complete Genome":
        return "Complete"
    if row["mimag_high_quality"] == "t":
        return "HQ"
    if row["mimag_medium_quality"] == "t":
        return "MQ"
    return "LQ"


# ---- sampling ---------------------------------------------------------------------------------------
def sample(meta, in_tree):
    by_phylum = defaultdict(lambda: defaultdict(list))
    for accession, row in meta.items():
        if accession in in_tree:
            by_phylum[row["phylum"]][row["genus"]].append(row)
    chosen = []

    def take(phylum, count):
        genera = by_phylum[phylum]
        # Well-known genera first: most species with type material, then most species.
        ranked = sorted(genera, key=lambda g: (-sum(r["type"] for r in genera[g]), -len(genera[g]), g))
        n_genera = max(1, min(len(ranked), round(count / 4.5)))
        picked_genera = ranked[:n_genera]
        per = [count // n_genera + (1 if i < count % n_genera else 0) for i in range(n_genera)]
        rows = []
        for genus, k in zip(picked_genera, per):
            species = sorted(genera[genus], key=lambda r: (not r["type"], random.random()))
            rows += species[:k]
        return rows

    for phylum, _, count in MAJOR + MINOR:
        chosen += take(phylum, count)
    named = {p for p, _, _ in MAJOR + MINOR}
    others = sorted((p for p in by_phylum if p not in named), key=lambda p: -sum(len(v) for v in by_phylum[p].values()))
    for phylum in others[:OTHER_COUNT]:
        chosen += take(phylum, 1)
    return chosen


# ---- Newick (iterative: the GTDB tree is too deep for recursion) ------------------------------------
class Node:
    __slots__ = ("name", "length", "support", "children", "parent")

    def __init__(self, parent=None):
        self.name, self.length, self.support, self.children, self.parent = "", None, None, [], parent


def parse_newick(text):
    root = Node()
    node, i, n = root, 0, len(text)
    while i < n:
        c = text[i]
        if c == "(":
            child = Node(node)
            node.children.append(child)
            node, i = child, i + 1
        elif c == ",":
            child = Node(node.parent)
            node.parent.children.append(child)
            node, i = child, i + 1
        elif c == ")":
            node, i = node.parent, i + 1
        elif c == ":":
            j = i + 1
            while j < n and text[j] not in ",();":
                j += 1
            node.length = float(text[i + 1:j])
            i = j
        elif c == ";":
            break
        elif c == "'":
            j = text.index("'", i + 1)
            node.name, i = text[i + 1:j], j + 1
        elif c.isspace():
            i += 1
        else:
            j = i
            while j < n and text[j] not in ",():;":
                j += 1
            node.name, i = text[i:j].strip(), j
    return root


def postorder(root):
    stack, out = [(root, False)], []
    while stack:
        node, done = stack.pop()
        if done or not node.children:
            out.append(node)
        else:
            stack.append((node, True))
            stack.extend((child, False) for child in node.children)
    return out


def prune(root, keep):
    """Keep only the tips in keep; merge single-child nodes (lengths add, the lower node's support stays)."""
    # Post-order: children are done before their parent. A node left without tips becomes a leaf
    # whose name is not in keep, so its parent drops it.
    for node in postorder(root):
        if not node.children:
            continue
        node.children = [c for c in node.children if c.children or c.name in keep]
        if not node.children:
            node.name = "\0"
            continue
        for k, child in enumerate(node.children):
            while len(child.children) == 1:
                only = child.children[0]
                only.length = (only.length or 0) + (child.length or 0)
                only.parent = node
                child = only
            node.children[k] = child
    while len(root.children) == 1:
        root = root.children[0]
    return root


def support_of(label):
    head = label.split(":")[0]
    try:
        return float(head)
    except ValueError:
        return None


def write_newick(root):
    out = []
    stack = [(root, 0)]
    while stack:
        node, state = stack.pop()
        if node.children and state < len(node.children):
            out.append("(" if state == 0 else ",")
            stack.append((node, state + 1))
            stack.append((node.children[state], 0))
            continue
        if node.children:
            out.append(")")
            support = support_of(node.name)
            if support is not None:
                out.append(f"{support:g}")
        else:
            out.append(node.name)
        if node is not root and node.length is not None:
            out.append(f":{node.length:.5g}")
    return "".join(out) + ";"


def tips_in_order(root):
    return [node.name for node in postorder(root) if not node.children]


# ---- TOML -------------------------------------------------------------------------------------------
def toml_value(value):
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return f"{value:g}" if isinstance(value, float) else str(value)
    if isinstance(value, list):
        return "[ " + ", ".join(toml_value(v) for v in value) + " ]"
    return '"' + str(value).replace("\\", "\\\\").replace('"', '\\"') + '"'


def table(header, rows):
    return "\n".join(["\t".join(header)] + ["\t".join(str(c) for c in row) for row in rows])


def dataset(kind, settings, data):
    lines = [f"[[dataset.{kind}]]"] + [f"{k} = {toml_value(v)}" for k, v in settings.items()]
    lines += ['sep = "\\t"', f'data = """\n{data}\n"""', ""]
    return "\n".join(lines)


def legend(settings, rows):
    lines = ["[[legends]]"] + [f"{k} = {toml_value(v)}" for k, v in settings.items()]
    lines += ['sep = "\\t"', 'data = """',
              table(["label", "shape", "fill_color", "stroke_color", "stroke_width"], rows), '"""', ""]
    return "\n".join(lines)


def main():
    meta = read_metadata()
    tree = parse_newick((SOURCE / "bac120.tree").read_text(encoding="utf8"))
    in_tree = {node.name for node in postorder(tree) if not node.children}
    chosen = sample(meta, in_tree)
    keep = {row["accession"] for row in chosen}
    tree = prune(tree, keep)
    order = tips_in_order(tree)
    assert set(order) == keep, "pruned tree lost tips"
    rows = {acc: meta[acc] for acc in order}

    colors = {p: c for p, c, _ in MAJOR + MINOR}
    phylum_color = lambda p: colors.get(p, OTHER_COLOR)

    # Clades named by first|last tip in tree order (the closest common ancestor of the two).
    def span(predicate):
        members = [acc for acc in order if predicate(rows[acc])]
        return members, f"{members[0]}|{members[-1]}" if len(members) > 1 else members[0]

    sections = []

    # Genera as colored ranges (genera with two or more tips), alternating greys.
    genus_rows, shade = [], 0
    seen = []
    for acc in order:
        genus = rows[acc]["genus"]
        if genus not in seen:
            seen.append(genus)
    for genus in seen:
        members, ident = span(lambda r, g=genus: r["genus"] == g)
        if len(members) < 2:
            continue
        shade += 1
        genus_rows.append([ident, genus, "#9a9a9a" if shade % 2 else "#c8c8c8"])
    sections.append(dataset("colored_range", {
        "name": "Genera", "scope": "Clade", "fill_opacity": 0.22, "show_border": False,
        "rounded_corner": True, "show_label": True, "label_font_size": 10, "rotate_label": True,
    }, table(["id", "range_label", "color"], genus_rows)))

    # Phylum branches: each phylum's clade (all phyla here are monophyletic in GTDB), or the tip.
    phyla_in_order = []
    for acc in order:
        if rows[acc]["phylum"] not in phyla_in_order:
            phyla_in_order.append(rows[acc]["phylum"])
    branch_rows, strip_rows = [], []
    for phylum in phyla_in_order:
        members, ident = span(lambda r, p=phylum: r["phylum"] == p)
        branch_rows.append([ident, phylum_color(phylum)])
        strip_rows.append([ident, phylum, phylum_color(phylum)])
    sections.append(dataset("branch", {"name": "Phylum branches", "scope": "clade", "width": 1.3},
                            table(["id", "color"], branch_rows)))

    # Genome quality as tip symbols.
    sections.append(dataset("node", {
        "name": "Genome quality", "border_color": "#333333", "border_width": 0.5, "scope": "node",
    }, table(["id", "shape", "fill", "node_size"],
             [[acc, *(lambda q: (q[0], q[1], q[2]))(QUALITY[quality(rows[acc])])] for acc in order])))

    # Species names instead of accessions.
    sections.append(dataset("leaf_label", {"name": "Species labels"},
                            table(["id", "new_label", "font_style"],
                                  [[acc, rows[acc]["species"], "Italic"] for acc in order])))

    # Phylum ring.
    sections.append(dataset("colored_strip", {
        "name": "Phylum", "strip_style": "box", "start_position": "outside", "margin_left": 2,
        "strip_width": 14, "box_border_width": 0, "show_labels": False,
    }, table(["id", "strip_label", "color"], strip_rows)))

    # Completeness and contamination (CheckM2).
    heat = {"margin_left": 1, "shape": "rectangle", "width_factor": 1.3, "col_spacing": 1,
            "row_spacing": 0.4, "border_width": 0, "show_colname": False}
    sections.append(dataset("heatmap", {"name": "Completeness (%)", **heat,
                                        "color_min": "#d73027", "color_mid": "#fee08b", "color_max": "#66bd63"},
                            table(["id", "Completeness"], [[a, rows[a]["checkm2_completeness"]] for a in order])))
    sections.append(dataset("heatmap", {"name": "Contamination (%)", **heat,
                                        "color_min": "#fff5f0", "color_mid": "#fb6a4a", "color_max": "#67000d"},
                            table(["id", "Contamination"], [[a, rows[a]["checkm2_contamination"]] for a in order])))

    # Genome size (Mb): one bar column per phylum colour, so every bar takes its phylum's colour.
    bar_phyla = [p for p in phyla_in_order if p in colors] + ["Other phyla"]
    def bar_cells(row):
        column = row["phylum"] if row["phylum"] in colors else "Other phyla"
        size = round(int(row["genome_size"]) / 1e6, 2)
        return [size if p == column else 0 for p in bar_phyla]
    sections.append(dataset("bar", {
        "name": "Genome size (Mb)", "bar_style": "stacked", "margin_left": 2, "height_factor": 1.25,
        "width_factor": 0.9, "border_width": 0, "show_baseline": False, "show_values": False,
        "show_labels": False, "color_palette": [colors.get(p, OTHER_COLOR) for p in bar_phyla],
    }, table(["id", *bar_phyla], [[a, *bar_cells(rows[a])] for a in order])))

    # Binary traits. Every tip of the bac120 tree is a GTDB species representative, so that column
    # would be all filled; type material is shown instead.
    sections.append(dataset("binary", {
        "name": "Type material / 16S rRNA", "margin_left": 2, "shape": ["square", "circle"],
        "size_factor": 0.85, "spacing_factor": 0.2, "border_width": 1,
        "color_palette": ["#6a3d9a", "#e66101"], "show_labels": False,
    }, table(["id", "Type material", "16S rRNA"],
             [[a, 1 if rows[a]["type"] else 0, 1 if rows[a]["ssu_count"] not in ("0", "", "none") else 0]
              for a in order])))

    # ---- legends -------------------------------------------------------------------------------------
    legend_style = {"show_border": False, "background_color": "rgba(255,255,255,0.6)",
                    "title_size": 13, "text_size": 11, "symbol_size": 11}
    phylum_entries = [[p, "square", colors[p], "#ffffff", 0] for p in phyla_in_order if p in colors]
    phylum_entries.append(["Other phyla", "square", OTHER_COLOR, "#ffffff", 0])
    counts = defaultdict(int)
    for acc in order:
        counts[quality(rows[acc])] += 1
    quality_y = 60 + 50 + 17 * len(phylum_entries)
    legends = [
        legend({"name": "Phylum", "show_name": True, "x": 24, "y": 60, **legend_style}, phylum_entries),
        legend({"name": "Genome quality", "show_name": True, "x": 24, "y": quality_y, **legend_style},
               [[f"{q} ({counts[q]})", {"Star": "star", "Circle": "circle", "Triangle": "triangle"}[s], f, "#333333", 0.5]
                for q, (s, f, _) in QUALITY.items()]),
        legend({"name": "Outer rings", "show_name": True, "x": 24, "y": quality_y + 110, **legend_style},
               [["Completeness", "square", "#66bd63", "#ffffff", 0],
                ["Contamination", "square", "#fb6a4a", "#ffffff", 0],
                ["Type material", "square", "#6a3d9a", "#6a3d9a", 1],
                ["16S rRNA gene", "circle", "#e66101", "#e66101", 1]]),
    ]

    n_phyla = len(phyla_in_order)
    notes = (f"GTDB {RELEASE} bacterial tree (bac120), {len(order)} species representatives from {n_phyla} phyla. "
             "Quality: CheckM2 / MIMAG; Complete = NCBI complete genome.")
    head = [
        f"# Biloba showcase: GTDB {RELEASE} bac120 tree pruned to {len(order)} species representatives.",
        "# Generated by examples/showcase/make_showcase.py from the GTDB tree and metadata.",
        "notes = '''", notes, "'''", "",
        "[trees]", f"\"GTDB {RELEASE} bacteria\" = '[&R] {write_newick(tree)}'", "",
        "[view]", 'layout = "radial"', "radial_arc = 345", "radial_rotation = 105", "branch_width = 1.2",
        "label_size = 6", "align_tips = false", "ring_gap = 4", "show_leaf_symbol = false", "show_notes = true",
        'node_label_style = "different-symbols"', "",
        "[view.branch_label]", 'source = "bootstrap"', "",
        "[view.branch_label.rules.1]", "min = 95", "max = 100", 'shape = "circle"', 'fill_color = "#000000"',
        'border_color = "#ffffff"', "border_width = 0.5", "size = 2.5", "",
    ]
    OUT.write_text("\n".join(head + legends + sections), encoding="utf8", newline="\n")
    print(f"{OUT}: {len(order)} tips, {n_phyla} phyla, {len(genus_rows)} genus ranges, quality {dict(counts)}")


if __name__ == "__main__":
    main()
