// Example dataset files shown (and copyable) in the dataset guide. Each one is a complete file
// that Biloba can open; tests/datasetGuide.test.js checks that.

export const guideExamples = {
  leaf_label: `[[dataset.leaf_label]]
name = "Highlighted genomes"
sep = "\\t"
data = """
id\tfont_size\tfont_style\tfont_color\tbackground_color\tnew_label
GCA_001234\t\tBold\t#d62728\t\t<i>Escherichia coli</i> K-12
GCA_005678\t14\tItalic\t\t#fff2cc\tStrain X
CONTAINS==Methano\t\t\t#336633\t\t
"""
`,
  node: `[[dataset.node]]
name = "Marked nodes"
sep = "\\t"
data = """
id\tnode_size\tshape\tfill\tborder_color\tborder_width\tscope
GCA_001234\t6\tCircle\t#d62728\t#000000\t1\tnode
GCA_001234|GCA_009999\t8\tStar\t#ffbf00\t#000000\t1\tnode
"""
`,
  branch: `[[dataset.branch]]
name = "Lineages"
sep = "\\t"
data = """
id\tcolor\tline_style\twidth\tscope
GCA_001234|GCA_005678\t#d62728\tsolid\t2\tclade
GCA_009999\t#1f77b4\tdashed\t\tnode
"""
`,
  colored_range: `[[dataset.colored_range]]
name = "Clades"
sep = "\\t"
data = """
id\trange_label\tscope\tcolor\tfill_opacity\tshow_label
GCA_001234|GCA_005678\tClade A\tClade\t#356638\t0.16\tTRUE
GCA_007777|GCA_009999\tClade B\tFull\t#1f77b4\t0.2\tTRUE
"""
`,
  colored_strip: `[[dataset.colored_strip]]
name = "Habitat"
strip_style = "box"
show_labels = true
label_position = "outside"
strip_width = 15
sep = "\\t"
data = """
id\tstrip_label\tcolor
GCA_001234|GCA_005678\tMarine\t#1f77b4
GCA_007777|GCA_009999\tSoil\t#8c564b
"""
`,
  heatmap: `[[dataset.heatmap]]
name = "Relative abundance (%)"
show_values = false
shape = "square"
color_min = "#fce74e"
color_mid = "#2a8f8c"
color_max = "#430351"
sep = "\\t"
data = """
id\tSample_A\tSample_B\tSample_C
GCA_001234\t0.0\t0.03\t0.012
GCA_005678\t1.2\t0.4\tNA
"""
`,
  bar: `[[dataset.bar]]
name = "Genome quality"
bar_style = "grouped"
color_palette = ["#1f77b4", "#ff7f0e"]
sep = "\\t"
data = """
id\tCompleteness\tContamination
GCA_001234\t79.8\t2.7
GCA_005678\t95.1\t0.4
"""
`,
  binary: `[[dataset.binary]]
name = "Genes present"
shape = ["square", "circle", "star"]
color_palette = ["#f8766d", "#00bfc4", "#7cae00"]
sep = "\\t"
data = """
id\tnosZ\tnirK\tamoA
GCA_001234\t1\t0\t-1
GCA_005678\t0\t1\t1
"""
`,
  gene_order: `[[dataset.gene_order]]
name = "nif cluster"
anchor = "nifH"
gene_colors = { nifH = "#d62728", nifD = "#1f77b4", nifK = "#2ca02c" }
sep = "\\t"
data = """
id\tgene\tstart\tend\tstrand\tdirection\tcolor
GCA_001234\tnifH\t1200\t2080\tforward
GCA_001234\tnifD\t2190\t3640\tforward
GCA_001234\tnifK\t3700\t5260\tforward
GCA_005678\tnifK\t48100\t49650\treverse\t-1
GCA_005678\tnifD\t49720\t51170\treverse
GCA_005678\tnifH\t51300\t52180\treverse\t\t#ff9896
"""
`,
  timescale: `[[dataset.timescale]]
name = "Cenozoic periods"
band_height = 16
sep = "\\t"
data = """
id\tstart\tend\tcolor\tshort_label\tlevel
Cenozoic\t66\t0\t#F2F91D\tCz\t1
Paleogene\t66\t23.04\t#FD9A52\tPg\t2
Neogene\t23.04\t2.58\t#FFE619\tN\t2
Quaternary\t2.58\t0\t#F9F97F\tQ\t2
"""
`,
  MSA: `[[dataset.MSA]]
name = "McrA alignment"
color_scheme = "clustal"
highlight = "consensus"
data = """
>GCA_001234
MADKLFINALKKKFEESPEEKY
>GCA_005678
MADKLFLNALKKKFAEDP-EKY
"""
`
};
