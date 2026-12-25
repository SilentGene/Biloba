// Writes the dataset pages docs/formats/dataset/*.md from the in-app dataset guide (Preferences →
// Dataset guide), so the documentation and the guide say the same: index.md holds the general
// sections (written here), and each type has its own page (summary, drawing, settings, data
// format, example from src/ui/datasetGuide/guideContent.js and guideExamples.js), so the docs'
// sidebar lists the types. time-trees.md in the same folder is written by hand. Also writes the
// Chinese text of every paragraph as a JSON map (English Markdown → Simplified Chinese), which
// docs/build.py --update puts into docs/locale/zh_CN/LC_MESSAGES/formats/dataset/*.po.
//
//   node scripts/dataset-docs.js [translations.json]
//
// docs/build.py --update runs it; tests/datasetDocs.test.js checks the pages are up to date.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { datasetGuideText, guideTypeOrder, isColumnName } from "../src/ui/datasetGuide/guideContent.js";
import { guideExamples } from "../src/ui/datasetGuide/guideExamples.js";
import { datasetDocDir, datasetDocPages, datasetTypePages, timeTreesPage } from "../src/automation/datasetDocPages.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATASET_DOC_DIR = path.join(ROOT, datasetDocDir);

/** The dataset pages as Markdown by page name, and their Chinese text: { pages, translations }. */
export function datasetDocs() {
  const en = datasetGuideText("en");
  const zh = datasetGuideText("zh-CN");
  const map = {};
  const tr = (e, z) => { if (e && z) map[e] = z; return e; };
  // <i>…</i> (italic markup in new_label) is shown as code, not read as HTML by Markdown.
  const cell = (s) => s.replace(/\|/g, "\\|").replace(/<i>[^<]*<\/i>|<\/?i>/g, (tag) => "`" + tag + "`");
  const code = (s) => "`" + s + "`";
  const anchors = {
    leaf_label: "dataset-leaf-label", node: "dataset-node", branch: "dataset-branch",
    colored_range: "dataset-colored-range", colored_strip: "dataset-colored-strip",
    heatmap: "dataset-heatmap", bar: "dataset-bar", binary: "dataset-binary", gene_order: "dataset-gene-order", MSA: "dataset-msa",
    timescale: "dataset-timescale",
  };

  function table(head, zhHead, rows, zhRows, isName = () => true) {
    head.forEach((h, i) => tr(h, zhHead[i]));
    const lines = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`];
    rows.forEach((row, r) => {
      const cells = row.map((c, i) => {
        if (i === 0) {
          // A name is code; a description such as "any other column" is in italics.
          if (isName(r)) return code(cell(c));
          return tr(`*${cell(c)}*`, `*${cell(zhRows[r][0])}*`);
        }
        return tr(cell(c), cell(zhRows[r][i]));
      });
      lines.push(`| ${cells.join(" | ")} |`);
    });
    return lines.join("\n");
  }

  const pages = {};
  let out = [];
  const page = (name) => { out = pages[name] = []; };
  const p = (e, z) => out.push(tr(e, z), "");
  const h = (level, e, z) => out.push(`${"#".repeat(level)} ${tr(e, z)}`, "");
  const raw = (s) => out.push(s, "");

  page("index");
  h(1, "Biloba dataset files", "Biloba 数据集文件");
  p(en.overview.paragraphs[0], zh.overview.paragraphs[0]);
  p("Dataset files are [TOML](https://toml.io) text files (`.toml`) and can be written by hand or with any spreadsheet plus a text editor. Each dataset's rows name leaves or clades of the tree; Biloba matches them by leaf name and draws the dataset. Rows that match nothing are listed after loading, so you can see what did not fit. `examples/datasets/` has one example for every type.",
    "数据集文件是 [TOML](https://toml.io) 文本文件（`.toml`），可以手写，也可以用任意电子表格加文本编辑器来写。数据集的每一行指向树上的末端或 clade，Biloba 按末端名称匹配后画出来。没有匹配上的行会在载入后列出来，方便检查。`examples/datasets/` 里每种类型都有一个示例。");
  p("The same explanations are in the app under Preferences → Dataset guide.",
    "应用里的“偏好设置 → 数据集使用说明”中也有同样的说明。");

  h(2, en.overview.stepsHeading, zh.overview.stepsHeading);
  en.overview.steps.forEach((s, i) => out.push(`${i + 1}. ${tr(s, zh.overview.steps[i])}`));
  out.push("");

  h(2, en.overview.typesHeading, zh.overview.typesHeading);
  tr("Looks like", "效果");
  tr("Dataset", "数据集");
  tr("What it does", "作用");
  out.push("| Looks like | Dataset | What it does |", "|---|---|---|");
  for (const type of guideTypeOrder) {
    const e = en.types[type], z = zh.types[type];
    const link = `[${e.name}](${datasetTypePages[type]}.md)`;
    tr(link, `[${z.name}](${datasetTypePages[type]}.md)`);
    out.push(`| ![${e.name}](../../_static/datasets/${type}.svg) | ${link} | ${tr(cell(e.summary), cell(z.summary))} |`);
  }
  out.push("");

  h(2, en.format.heading, zh.format.heading);
  p("Each dataset is one table that starts with `[[dataset.<type>]]` (two brackets), for example `[[dataset.heatmap]]`. Under it come `name` (required, in quotes) and any settings, all as `key = value` lines; settings left out use Biloba's default. Last come `sep`, the column separator, and `data`, the table between `\"\"\"` and `\"\"\"`:",
    "每个数据集是一张以 `[[dataset.<type>]]`（两层方括号）开头的表，例如 `[[dataset.heatmap]]`。下面写 `name`（必须有，要加引号）和各项设置，都是 `key = value` 的形式；没写的设置使用 Biloba 的默认值。最后写列分隔符 `sep` 和数据表 `data`，表格写在 `\"\"\"` 和 `\"\"\"` 之间：");
  raw("```toml\n" + guideExamples.heatmap.trimEnd() + "\n```");
  out.push(
    table(["Key", "Meaning"], ["键", "含义"], [
      ["name", "Required: the dataset's name (text in quotes), shown in the dataset list."],
      ["settings", "Optional, all directly in the table as `key = value`. Settings left out use Biloba's defaults. The page of each type lists all of its settings with their defaults."],
      ["sep", "The column separator: `'\\s'` for any run of spaces and tabs (also used if `sep` is left out), `\"\\t\"` (tab), `\",\"` or `\";\"`. Write `'\\s'` in single quotes: in `\"...\"` a backslash starts an escape, and `\"\\s\"` is not valid TOML. With `'\\s'` a cell cannot contain spaces; use `\"\\t\"` for such tables."],
      ["data", "Required: the table, as a multi-line text block."],
    ], [
      ["name", "必填：数据集的名称（加引号的文本），显示在数据集列表里。"],
      ["settings", "可选，都以 `key = value` 的形式直接写在表里。没写的设置使用 Biloba 的默认值。每种类型的页面都列出了它的全部设置及默认值。"],
      ["sep", "列分隔符：`'\\s'` 表示任意连续的空格和制表符（不写 `sep` 时也用它），`\"\\t\"`（制表符），`\",\"` 或 `\";\"`。`'\\s'` 要用单引号：在 `\"...\"` 里反斜杠表示转义，`\"\\s\"` 不是合法的 TOML。用 `'\\s'` 时单元格里不能有空格；这样的表请用 `\"\\t\"`。"],
      ["data", "必填：数据表，写成多行文本块。"],
    ], (i) => i !== 1), "");
  // "settings" is a description, not a key name: it was written as *settings*; fix its translation.
  tr("*settings*", "*设置*");
  p("The first line of the table that does not start with `#` is the header and must have an `id` column (`id`, `ID` or `Id`); the other columns depend on the type. Every line starting with `#` is ignored, and so are empty lines. An empty cell means \"not set\": the row keeps the default for that column.",
    "表格中第一个不以 `#` 开头的行是表头，必须有 `id` 列（`id`、`ID`、`Id` 都可以）；其他列取决于数据集类型。所有以 `#` 开头的行和空行都会被忽略。空单元格表示“不设置”：这一行在该列使用默认值。");
  p("One file may hold several datasets, of the same or different types, one `[[dataset.<type>]]` table after the other; opening it adds each of them, in file order. A Biloba project stores its datasets the same way.",
    "一个文件可以包含多个数据集，类型可以相同也可以不同，一个 `[[dataset.<type>]]` 表接着一个；打开文件时按文件中的顺序逐个添加。Biloba 项目也用同样的方式保存数据集。");
  p("The file must be valid TOML. Text values go in quotes (`name = \"Nodes\"`, not `name = Nodes`); numbers and `true`/`false` do not. Inside `\"\"\"...\"\"\"` a backslash starts an escape as in any TOML text (`\\t` is a tab, `\\\\` is one backslash). If the table holds backslashes that should stay as they are, such as Windows paths, write it between `'''` and `'''` instead: nothing inside is changed. Biloba does this itself when it saves such a table.",
    "文件必须是合法的 TOML。文字值要加引号（`name = \"Nodes\"`，而不是 `name = Nodes`）；数字和 `true`/`false` 不加。在 `\"\"\"...\"\"\"` 中，反斜杠和任何 TOML 文本一样表示转义（`\\t` 是制表符，`\\\\` 是一个反斜杠）。如果表格里有需要原样保留的反斜杠（例如 Windows 路径），改用 `'''` 和 `'''` 包住表格：里面的内容不会被改动。Biloba 保存这样的表格时会自动这样做。");

  h(2, en.ids.heading, zh.ids.heading);
  p(en.ids.paragraphs[0], zh.ids.paragraphs[0]);
  out.push(table(en.ids.head, zh.ids.head, en.ids.rows, zh.ids.rows), "");
  p(en.ids.note, zh.ids.note);
  p("Patterns (`CONTAINS==` to `REGEX==`) compare with the leaf names in the tree file, not with labels changed by `new_label`. An empty pattern text or an invalid regular expression matches nothing. Leaf labels and strips use every leaf in a clade; node symbols, branch styles and ranges use the clade's node.",
    "模式（`CONTAINS==` 到 `REGEX==`）比较的是树文件里的末端名称，不是被 `new_label` 改过的标签。模式文字为空或正则表达式无效时不匹配任何末端。末端标签和色带作用于 clade 里的每个末端；节点符号、分支样式和色块作用于 clade 的节点。");

  const styleRules = out;

  const notes = {
    node: [[
      "The node dialogs on the canvas write symbols and the look of clade names into a `node` dataset named `Manual node symbols`, one row per node and scope; their rows win over the style rules. A row with only the `label_*` columns draws no symbol.",
      "画布上的节点对话框把符号和 clade 名称的样式写进名为 `Manual node symbols` 的 `node` 数据集，每个节点和范围一行；这些行优先于样式规则。只有 `label_*` 列的行不画符号。",
    ]],
    branch: [[
      "The branch dialog on the canvas, and the triangle colors of the collapsed-clade dialog, write into a `branch` dataset named `Manual branch styles`. A row with only the `triangle_*` columns styles no branch.",
      "画布上的分支对话框，以及折叠 clade 对话框里的三角形颜色，都写进名为 `Manual branch styles` 的 `branch` 数据集。只有 `triangle_*` 列的行不改变分支样式。",
    ]],
    timescale: [[
      "Start and end are compared with the time axis as it is shown, so the same dataset fits a tree whose ages are scaled to Ma in the Time Tree section; rows outside the axis are not drawn. The bands are drawn with the time axis, so turn the axis on to see them.",
      "start 和 end 按时间轴上显示的数值比较，所以同一个数据集适用于在“时间树”分区中换算成 Ma 的树；超出时间轴范围的行不绘制。色带随时间轴一起绘制，需要打开时间轴才能看到。",
    ], [
      "The Time Tree section makes such a dataset from the International Chronostratigraphic Chart of the International Commission on Stratigraphy (ICS, CC BY 4.0): choose the ranks (eon, era, period, epoch, age) and click Add as dataset. The ages must be ages before present in Ma (set Unit to Ma). It keeps the intervals that reach into the tree's ages, with the chart's colors and codes as `short_label`, the coarsest rank farthest from the tree.",
      "“时间树”分区可以用国际地层委员会（ICS）的国际年代地层表（CC BY 4.0）生成这样的数据集：选择层级（宙、代、纪、世、期）后点“添加为数据集”。年龄必须是以 Ma 为单位的距今年龄（把“单位”设为 Ma）。它只保留与树的年龄范围有交集的区间，颜色用年代表的颜色，`short_label` 用年代表的代号，最粗的层级离树最远。",
    ]],
    gene_order: [[
      "All rows are drawn at one scale, so lengths can be compared between leaves. Genes that overlap are drawn over each other where they are, or one above the other with `split_overlaps`. A leaf has one cluster: genes on different contigs have no common positions and cannot share a row.",
      "所有行使用同一比例，因此可以在末端之间比较长度。重叠的基因按实际位置叠画，设 `split_overlaps` 则上下分行。每个末端只有一个基因簇：不同 contig 上的基因没有共同的坐标，不能画在同一行。",
    ], [
      "Colors, from strongest to weakest: the `color` column of a row, `gene_colors`, the palette. To explain the colors, make a legend from the dataset: it lists every gene name.",
      "颜色的优先级从高到低：该行的 `color` 列、`gene_colors`、调色板。需要说明颜色时，可以从这个数据集生成图例，它会列出每个基因名。",
    ]],
    MSA: [[
      "`data` holds aligned sequences in FASTA form instead of a table, so there is no `sep`. A line starting with `>` names a sequence (a leaf name); the lines up to the next `>` are its residues, spaces dropped. `-`, `.` and `~` are gaps. Lines starting with `#` are ignored. All sequences must be equally long, and a name may appear once.",
      "`data` 里是 FASTA 格式的比对序列而不是表格，所以没有 `sep`。以 `>` 开头的行给出序列名（末端名称），到下一个 `>` 之前的行是它的残基，空格会被去掉。`-`、`.` 和 `~` 表示空位。以 `#` 开头的行会被忽略。所有序列必须等长，每个名称只能出现一次。",
    ], [
      "Drawn only in the rectangular layout. The consensus and conservation count every sequence of the dataset, whether a leaf matches it or not; a project keeps them all.",
      "只在矩形布局中绘制。一致序列和保守性统计数据集里的所有序列，不论是否匹配到末端；项目会把它们全部保存。",
    ]],
  };

  for (const type of guideTypeOrder) {
    const e = en.types[type], z = zh.types[type];
    page(datasetTypePages[type]);
    raw(`(${anchors[type]})=`);
    h(1, e.name, z.name);
    raw(`\`[[dataset.${type}]]\``);
    p(cell(e.summary), cell(z.summary));
    raw(`![${e.name}](../../_static/datasets/${type}.svg)`);
    for (const [ne, nz] of notes[type] || []) p(ne, nz);
    if (e.settings.length) {
      h(2, en.settingsHeading, zh.settingsHeading);
      out.push(table(en.settingHead, zh.settingHead, e.settings, z.settings), "");
    }
    h(2, en.dataHeading, zh.dataHeading);
    if (type !== "MSA") p(e.columnsNote || en.columnsNote, z.columnsNote || zh.columnsNote);
    out.push(table(en.columnHead, zh.columnHead, e.columns, z.columns, (i) => isColumnName(type, i)), "");
    out.push(`## ${tr(en.exampleHeading, zh.exampleHeading)} \`${type}.toml\``, "");
    tr(`${en.exampleHeading} \`${type}.toml\``, `${zh.exampleHeading} \`${type}.toml\``);
    raw("```toml\n" + guideExamples[type].trimEnd() + "\n```");
  }

  // Style rules come on the overview page, after the ids.
  out = styleRules;
  out.push("(style-rules)=");
  h(2, "Style rules", "样式规则");
  p("The Style Editor button at the right end of the toolbar edits rules such as \"every leaf whose name contains `Ref`: bold, red, star symbol\". They are kept as two ordinary datasets, saved with the project: the label styles as a `leaf_label` dataset named `Label style rules`, the symbols as a `node` dataset named `Symbol style rules`, one row per rule with the rule's pattern as `id`. Like all datasets they are matched again whenever the tree changes (other trees of the file, rerooting, pruning), and a rule matching no leaf is kept.",
    "工具栏右端的样式编辑器按钮用来编辑这样的规则：“名称包含 `Ref` 的所有末端：粗体、红色、星形符号”。它们保存为两个普通数据集，随项目一起保存：标签样式是名为 `Label style rules` 的 `leaf_label` 数据集，符号是名为 `Symbol style rules` 的 `node` 数据集，每条规则一行，规则的模式写在 `id` 里。和所有数据集一样，树改变时（文件中的其他树、重新定根、修剪）会重新匹配，没有匹配到末端的规则也会保留。");
  p("Lower rows win over higher ones. Styles set on one leaf by hand win over rules, and rules win over other datasets.",
    "下面的行优先于上面的行。手动设置在单个末端上的样式优先于规则，规则优先于其他数据集。");

  h(2, "Errors", "错误");
  p("When a dataset cannot be read, Biloba says where:", "数据集无法读取时，Biloba 会指出位置：");
  const errs = [
    ["`Line 2, column 8: ...`: the file is not valid TOML at that spot (often a text value without quotes).", "`Line 2, column 8: ...`：文件在该处不是合法的 TOML（常见原因是文字值没有加引号）。"],
    ["`Line 9: node_size \"big\" for B must be a number above 0`: a cell of the table has a value the column does not accept. The line number counts from the top of the file.", "`Line 9: node_size \"big\" for B must be a number above 0`：表格中某个单元格的值不被该列接受。行号从文件开头算起。"],
    ["`[[dataset.node]] name must be text in quotes`, `[[dataset.node]] sep must be text`: a setting has the wrong kind of value.", "`[[dataset.node]] name must be text in quotes`、`[[dataset.node]] sep must be text`：某个设置的值类型不对。"],
  ];
  for (const [e, z] of errs) out.push(`- ${tr(e, z)}`);
  out.push("");
  // The type pages (and Time trees) as the second level of the docs' sidebar.
  raw(["```{toctree}", ":maxdepth: 1", ":hidden:", "", ...Object.values(datasetTypePages), timeTreesPage, "```"].join("\n"));

  const markdown = {};
  for (const name of datasetDocPages) markdown[name] = pages[name].join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  return { pages: markdown, translations: map };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { pages, translations } = datasetDocs();
  mkdirSync(DATASET_DOC_DIR, { recursive: true });
  for (const [name, markdown] of Object.entries(pages)) writeFileSync(path.join(DATASET_DOC_DIR, `${name}.md`), markdown);
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(translations, null, 1));
}
