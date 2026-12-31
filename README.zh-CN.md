<p align="center">
  <img src="public/logo-360px.png" alt="Biloba logo" width="140">
</p>

<h1 align="center">Biloba</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.zh-CN.md"><b>中文</b></a> ·
  <a href="https://silentgene.github.io/Biloba/">项目主页</a> ·
  <a href="https://silentgene.github.io/Biloba/docs/zh_CN/">文档</a> ·
  <a href="https://silentgene.github.io/Biloba/app/">网页版</a> ·
  <a href="https://github.com/SilentGene/Biloba/issues">反馈</a>
</p>

<p align="center">
  <b>在 Windows、macOS、Linux 或浏览器中查看、注释和导出系统发育树，并内置供 AI 助手使用的 MCP 服务。</b>
</p>

<p align="center">
  <a href="https://github.com/SilentGene/Biloba/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SilentGene/Biloba/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://silentgene.github.io/Biloba/docs/zh_CN/"><img alt="文档" src="https://img.shields.io/badge/docs-online-2f6f9f"></a>
  <a href="#-功能"><img alt="平台：Windows、macOS、Linux、网页" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-4c7a34"></a>
  <a href="#-ai-助手-mcp"><img alt="内置 MCP 服务" src="https://img.shields.io/badge/MCP-built--in-6b4fbb"></a>
  <a href="https://silentgene.github.io/Biloba/app/"><img alt="在浏览器中试用" src="https://img.shields.io/badge/try%20it-in%20your%20browser-336633"></a>
  <a href="https://tauri.app"><img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24c8db?logo=tauri&logoColor=white"></a>
  <a href="https://react.dev"><img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black"></a>
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-5fa04e?logo=nodedotjs&logoColor=white">
  <a href="LICENSE"><img alt="许可证：AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue"></a>
</p>

https://github.com/user-attachments/assets/8f42c582-1378-4acd-80fa-a1d994c06c1c

- **到处都能用**：Windows、macOS 和 Linux 桌面应用，同一个应用也能在浏览器里运行。
- **数据属于你自己**：树和数据集都在你自己的电脑上处理，从不经过服务器；只有当你把它们保存到自己的 GitHub 时才会离开你的电脑。
- **可以把工作存在 GitHub**：在你自己的（私有或公开）GitHub 仓库中打开和保存树与项目，每次保存都是一次提交。
- **多种方式展示一棵树**：多种布局，并可用样式、分支名称、彩色范围、热图、柱状图、序列比对等进行注释。
- **让 AI 替你点鼠标**：内置的 MCP 服务让 Claude、Codex、Gemini等 AI 助手替你打开、注释、检查和导出树，你可以在一旁看着，随时撤销。

## ⬇️ 下载

Windows、macOS 和 Linux 的安装包在 [Releases 页面](https://github.com/SilentGene/Biloba/releases/latest)。网页版无需安装：它在浏览器中运行，文件始终留在你的电脑上。

<p align="center">
  <a href="https://github.com/SilentGene/Biloba/releases/latest"><img alt="下载桌面版" src="https://img.shields.io/badge/%E2%AC%87%20%E4%B8%8B%E8%BD%BD-%E6%A1%8C%E9%9D%A2%E7%89%88-4c7a34?style=for-the-badge"></a>
  <a href="https://silentgene.github.io/Biloba/app/"><img alt="打开网页版" src="https://img.shields.io/badge/%F0%9F%8C%90%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=for-the-badge"></a>
</p>

## 🌳 示例树

点击任意一棵树，即可在网页版中直接打开，所有数据集、图例和设置都可以随意查看和修改。在桌面版中，它们位于树库的“示例”合集里。

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/showcase.toml"><img src="docs/_static/examples/showcase.jpg" alt="GTDB 细菌树" width="400"></a><br>
      <b>GTDB 细菌树</b><br>
      <sub>环形布局的 396 个物种，带有属的彩色范围、基因组质量符号、热图、基因组大小柱状图和二分数据。</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/showcase.toml"><img alt="在网页版中打开" src="https://img.shields.io/badge/%E2%96%B6%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/showcase.toml"><code>showcase.toml</code></a>
    </td>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/bacteria_timetree.toml"><img src="docs/_static/examples/bacteria_timetree.jpg" alt="细菌定年树" width="400"></a><br>
      <b>细菌定年树</b><br>
      <sub>配有地质年代表的时间树，显示节点年龄区间、按生活方式着色的分支以及大氧化事件。改编自 <a href="https://doi.org/10.1126/science.adp1853">Davín et al. 2025</a>（<a href="https://doi.org/10.6084/m9.figshare.23899299">数据</a>，CC BY 4.0）。</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/bacteria_timetree.toml"><img alt="在网页版中打开" src="https://img.shields.io/badge/%E2%96%B6%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/bacteria_timetree.toml"><code>bacteria_timetree.toml</code></a>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/HgcA_MSA.toml"><img src="docs/_static/examples/HgcA_MSA.jpg" alt="HgcA 基因树与序列比对" width="400"></a><br>
      <b>HgcA 基因树与序列比对</b><br>
      <sub>来自沉积物宏基因组的 HgcA 序列，按门着色，旁边是核心基序的序列比对及其共有序列和保守性。</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/HgcA_MSA.toml"><img alt="在网页版中打开" src="https://img.shields.io/badge/%E2%96%B6%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/HgcA_MSA.toml"><code>HgcA_MSA.toml</code></a>
    </td>
    <td align="center" valign="top" width="50%">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/methanogen_MAGs.toml"><img src="docs/_static/examples/methanogen_MAGs.jpg" alt="产甲烷菌基因组与代谢潜力" width="400"></a><br>
      <b>产甲烷菌基因组与代谢潜力</b><br>
      <sub>按分支分组的产甲烷菌 MAG，旁边是各产甲烷途径的标记基因。</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/methanogen_MAGs.toml"><img alt="在网页版中打开" src="https://img.shields.io/badge/%E2%96%B6%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/methanogen_MAGs.toml"><code>methanogen_MAGs.toml</code></a>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" colspan="2">
      <p><a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/nif_gene_clusters.toml"><img src="docs/_static/examples/nif_gene_clusters.jpg" alt="细菌固氮基因簇" width="800"></a><br>
      <b>细菌固氮基因簇</b><br>
      <sub>50 个细菌基因组中 <i>nifH</i> 上下游的基因簇，以该基因对齐，并展示分类、基因组完整度和 GC 含量。</sub></p>
      <a href="https://silentgene.github.io/Biloba/app/?open=examples/showcase/nif_gene_clusters.toml"><img alt="在网页版中打开" src="https://img.shields.io/badge/%E2%96%B6%20%E6%89%93%E5%BC%80-%E7%BD%91%E9%A1%B5%E7%89%88-2f6f9f?style=flat-square" align="absmiddle"></a> <a href="examples/showcase/nif_gene_clusters.toml"><code>nif_gene_clusters.toml</code></a>
    </td>
  </tr>
</table>

## 📸 界面截图

<p align="center">
  <a href="docs/_static/screenshots/main-window.jpg"><img src="docs/_static/screenshots/main-window.jpg" alt="一个窗口，一目了然" width="100%"></a>
</p>
<p align="center"><b>一个窗口，一目了然</b><br><sub>左侧是数据集、图例和备注，中间是树，右侧是各项设置。</sub></p>

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/time-tree.jpg"><img src="docs/_static/screenshots/time-tree.jpg" alt="给树更多空间" width="400"></a><br>
      <b>给树更多空间</b><br>
      <sub>两侧面板都可以收起；多个文件以标签页同时打开。</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/start-page.jpg"><img src="docs/_static/screenshots/start-page.jpg" alt="起始页" width="400"></a><br>
      <b>起始页</b><br>
      <sub>导入树、打开项目，或继续处理最近的文件。</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-settings.jpg"><img src="docs/_static/screenshots/dataset-settings.jpg" alt="数据集设置与表格" width="400"></a><br>
      <b>数据集设置与表格</b><br>
      <sub>调整数据集的外观，像电子表格一样编辑每一行，树会立即更新。</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-toml.jpg"><img src="docs/_static/screenshots/dataset-toml.jpg" alt="数据集就是纯文本" width="400"></a><br>
      <b>数据集就是纯文本</b><br>
      <sub>每个数据集也可以直接以 TOML 文本编辑。</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/library.jpg"><img src="docs/_static/screenshots/library.jpg" alt="树库" width="400"></a><br>
      <b>树库</b><br>
      <sub>查找最近的文件，把树整理成合集，并查看每个文件包含哪些数据集。</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <a href="docs/_static/screenshots/dataset-guide.jpg"><img src="docs/_static/screenshots/dataset-guide.jpg" alt="内置数据集使用说明" width="400"></a><br>
      <b>内置数据集使用说明</b><br>
      <sub>在应用内说明每种数据集的作用和写法。</sub>
    </td>
  </tr>
</table>

## ✨ 功能

- **树格式**：Newick、Nexus、phyloXML、NeXML 和 phyJSON；一个文件可以包含多棵树，每棵树一个标签页。
- **布局**：矩形、斜线、圆形和无根。
- **编辑树**：折叠、旋转、剪枝（Treemmer）和重定根（手动，或用中点法、MinVAR、MAD），全部可以撤销。
- **节点样式**：给单个节点或整个分支设置标签、符号和分支样式，命名分支，还可以按叶子名模式设置样式规则。
- **数据集**：多种类型，从标签样式到热图和序列比对（见[支持的数据集](#-支持的数据集)）。重定根和剪枝后它们仍然跟着树走。
- **图例和比例尺**：手动编写或从数据集推断，可以放在画布上任何位置。
- **大型树**：支持数万个叶子的树；重定根和剪枝在后台运行，显示进度并可以取消。
- **导出**：SVG、PNG、JPG 和 PDF。
- **项目**：所有内容保存在一个可读的 `.toml` 文件中（也可以是嵌入了项目的 Nexus 文件），节点按叶子名保存。
- **GitHub 存储**：登录一次，即可在自己的仓库中打开和保存文件；Ctrl+S 就是一次提交（桌面版）。
- **AI 助手（MCP）**：为 Claude、Codex、Gemini 和其他 MCP 客户端提供几十种工具，可以连接正在运行的应用，也可以作为独立服务运行（见[下文](#-ai-助手-mcp)）。
- **桌面版和网页版**：用 Tauri 构建的 Windows、macOS 和 Linux 桌面应用，以及部署在 GitHub Pages 上的网页版；两者都在你自己的电脑上完成所有工作。
- **语言**：英语、中文（简体和繁体）、日语、韩语、西班牙语、法语和德语。

## 📁 项目文件

Biloba 能读取常见的树格式（Newick、Nexus、phyloXML、NeXML、phyJSON），并能把树保存为 Newick 或 Nexus。不过，要保留一棵树的**全部**内容，请把它保存为 Biloba 项目：一个纯文本的 **TOML** 文件。

项目由一个个现成的块组成，就像搭积木：`[trees]` 存放树，`[view]` 决定树怎么画，每个 `[[dataset.<type>]]` 是一个数据集；另外还有折叠和旋转节点、图例和笔记的块。把图保存为项目，以后再打开这个文件，它会和你离开时一模一样。一个最小的项目：

```toml
# Biloba project file

[trees]
tree_1 = '((A:0.1,B:0.2):0.3,(C:0.15,D:0.25):0.1);'

[view]
layout = "radial"

[[dataset.heatmap]]
name = "Completeness (%)"
sep = "\t"
data = """
id	Completeness
A	99.98
B	69.79
C	94.82
D	87.21
"""
```

节点按叶子名保存，从不使用内部 id，所以即使树以另一种顺序重写，项目仍然能对上。所有块和设置都在[项目文件](https://silentgene.github.io/Biloba/docs/zh_CN/formats/project.html)中有说明。

## 🧬 支持的数据集

数据集给树添加信息。点击一种类型可查看它的列和设置。

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/leaf-label.html"><img src="docs/_static/datasets/leaf_label.svg" alt="标签样式数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/leaf-label.html"><b>标签样式</b></a> <code>leaf_label</code><br>
      <sub>给叶子标签设置颜色、背景、大小、粗体或斜体，或者替换标签文字。</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/node.html"><img src="docs/_static/datasets/node.svg" alt="节点符号数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/node.html"><b>节点符号</b></a> <code>node</code><br>
      <sub>在叶子或内部节点上画符号，例如标出关键基因组或支持度高的分支。</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/branch.html"><img src="docs/_static/datasets/branch.svg" alt="分支样式数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/branch.html"><b>分支样式</b></a> <code>branch</code><br>
      <sub>给分支着色、画虚线或加粗以标出一个谱系；也决定折叠分支的外观。</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/colored-range.html"><img src="docs/_static/datasets/colored_range.svg" alt="彩色范围数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/colored-range.html"><b>彩色范围</b></a> <code>colored_range</code><br>
      <sub>给分支背后的区域着色并命名，用来表示目、科或其他类群。</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/colored-strip.html"><img src="docs/_static/datasets/colored_strip.svg" alt="彩色条带数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/colored-strip.html"><b>彩色条带</b></a> <code>colored_strip</code><br>
      <sub>在标签旁用条带、线条或括号标出一组叶子，可以附加文字。</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/heatmap.html"><img src="docs/_static/datasets/heatmap.svg" alt="热图数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/heatmap.html"><b>热图</b></a> <code>heatmap</code><br>
      <sub>叶子旁的一格格单元，每个样本或变量一列，按数值着色。</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/bar.html"><img src="docs/_static/datasets/bar.svg" alt="柱状图数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/bar.html"><b>柱状图</b></a> <code>bar</code><br>
      <sub>叶子旁的柱子，表示基因组大小或质量等数值，可以是单个或堆叠的。</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/binary.html"><img src="docs/_static/datasets/binary.svg" alt="二分数据" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/binary.html"><b>二分数据</b></a> <code>binary</code><br>
      <sub>每个性状一个符号：存在时实心，不存在时空心。适合表示基因或性状。</sub>
    </td>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/msa.html"><img src="docs/_static/datasets/MSA.svg" alt="序列比对数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/msa.html"><b>序列比对</b></a> <code>MSA</code><br>
      <sub>叶子旁的序列比对，按残基着色，并显示一致序列和保守性。</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/gene-order.html"><img src="docs/_static/datasets/gene_order.svg" alt="基因排列数据集" width="230"></a><br>
      <a href="https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/gene-order.html"><b>基因排列</b></a> <code>gene_order</code><br>
      <sub>把每个叶子的基因簇画成一排箭头，并按选定的基因对齐。</sub>
    </td>
    <td></td>
    <td></td>
  </tr>
</table>

数据集文件是纯文本的 TOML。每个数据集是一个 `[[dataset.<type>]]` 表，包含名称、设置、列分隔符和数据表；一个文件可以包含多个数据集：

```toml
[[dataset.heatmap]]
name = "Relative abundance (%)"
color_min = "#fce74e"
color_max = "#430351"
sep = "\t"
data = """
id	Sample_A	Sample_B
Seamount-1	0	0.0298
# lines starting with # are ignored
ASW-3	0	0.0147
"""
```

每一行用 `id` 指定叶子：可以是叶子名，`LeafA|LeafB` 表示这两个叶子所跨的分支，也可以是 `CONTAINS==GCA` 这样的模式。`examples/datasets/` 里每种类型都有一个示例，应用中的“偏好设置 → 数据集使用说明”也逐一介绍了它们。

## 🤖 AI 助手 (MCP)

Biloba 把自己的操作提供给 AI 助手（Claude Code、Claude Desktop 和其他 [MCP](https://modelcontextprotocol.io) 客户端）：打开树、查找节点、重定根和剪枝、设置节点和分支样式、彩色范围和条带、数据集、图例、视图设置、截图、导出图片以及保存项目。

- **实时连接桌面应用**：偏好设置 → **AI 连接** → 打开 **允许 AI 连接**。之后应用会监听 `http://127.0.0.1:52718/mcp`（只限本机，并需要令牌），对话框里会给出注册命令，例如：

  ```bash
  claude mcp add --scope user --transport http biloba http://127.0.0.1:52718/mcp --header "Authorization: Bearer <token>"
  ```

  助手做的每一处改动你都能看到，按 Ctrl+Z 就能撤销。
- **独立运行，不需要应用**：在源码目录中运行 `npm run mcp` 会启动一个 stdio 服务，例如 `claude mcp add --scope user biloba -- node /path/to/Biloba/mcp/server.js`。它把树保存在内存中，直到你保存为止。截图和导出图片时，它会在电脑上已安装的 Edge、Chrome 或 Chromium 无头模式中用应用自己的代码绘图。

### 💬 试着这样对 AI 说

连接好之后，在 Biloba 中打开一棵树，用平常说话的方式告诉助手你想做什么：

- **重定根**

  > 使用 Biloba MCP，帮我把正在打开的这棵树用中点置根法置根。

- **把表格变成热图**

  > 使用 Biloba MCP，把我提供给你的这个基因组完整度表格用 heatmap 数据集的形式添加到正在打开的树上。

- **设计一张用于发表的图**

  > 我想要发表这棵进化树。现在我提供给你关于这棵树的所有 metadata 表格，请使用 Biloba MCP，帮我决定怎么用各种各样的数据集美化它。

工具列表、指定节点的方式和安全规则见[连接 AI 助手](https://silentgene.github.io/Biloba/docs/zh_CN/development/mcp.html)。

## 📖 文档

**[阅读文档](https://silentgene.github.io/Biloba/docs/zh_CN/)**（[English](https://silentgene.github.io/Biloba/docs/)），内容包括：

- [数据集文件](https://silentgene.github.io/Biloba/docs/zh_CN/formats/dataset/index.html)：每种数据集类型、每一列和每个设置。
- [项目文件](https://silentgene.github.io/Biloba/docs/zh_CN/formats/project.html)：项目保存了什么，以及它是怎么写的。
- [连接 AI 助手（MCP）](https://silentgene.github.io/Biloba/docs/zh_CN/development/mcp.html)：实时连接、独立服务和所有工具。
- [命令行与 HPC](https://silentgene.github.io/Biloba/docs/zh_CN/development/cli.html)：不打开应用窗口，在脚本和集群上画树。
- [在 GitHub 中存储项目](https://silentgene.github.io/Biloba/docs/zh_CN/development/github-storage.html)：登录并保存到你自己的仓库。

## 🌐 网页版

同一个应用可以直接在浏览器中运行：**[silentgene.github.io/Biloba/app](https://silentgene.github.io/Biloba/app/)**，与桌面版的区别是：

- 文件通过浏览器打开和保存。在 Chrome 和 Edge 中，Ctrl+S 会写回之前打开或保存过的文件；在其他浏览器中，保存会下载一份副本。
- 仍然可以把文件拖到窗口上。GitHub 存储和 AI 连接需要桌面版。
- 一切仍然在浏览器本地运行：树和数据集不会上传到任何地方。

工作流 `.github/workflows/pages.yml` 会在每次推送到 `main` 时构建[主页](https://silentgene.github.io/Biloba/)（`site/`）、网页版（在 `app/` 下）和文档（在 `docs/` 下），并部署到 GitHub Pages；`npm run build:pages` 可以在本地构建前两者。要在 fork 中启用它，请把 **Settings → Pages → Build and deployment → Source** 设为 **GitHub Actions**。

## 🛠️ 开发

你需要 Node.js 24；构建桌面应用还需要 [Tauri 的前置依赖](https://tauri.app/start/prerequisites/)（Rust 工具链）。

```bash
npm install
```

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动带热重载的桌面应用 |
| `npm run dev:vite` | 只在浏览器中运行网页前端（文件通过浏览器打开） |
| `npm test` | 运行单元测试（`node --test`） |
| `npm run lint` | 运行 ESLint |
| `npm run typecheck` | 检查 `model/`、`io/` 和 `state/` 中的 JSDoc 类型 |
| `npm run check` | 一次完成 lint、类型检查、测试和构建 |
| `npm run build` | 把前端构建到 `dist/` |
| `npm run build:pages` | 构建网站：主页在 `dist/`，网页版在 `dist/app/` |
| `npm run tauri:build` | 构建可安装的桌面安装包 |
| `npm run mcp` | 启动供 AI 助手使用的独立 MCP 服务（stdio） |
| `node cli/biloba.js --help` | 用命令行画树 |

## 🍃 为什么叫“Biloba”？

Biloba（读作 /baɪˈloʊbə/，近似“百-楼-巴”）这个名字来自银杏的学名 *Ginkgo biloba*。银杏起源于中国，是地球上最古老的树种之一：它的谱系最早可追溯至数亿年前，被称为“活化石”。用一棵家族历史如此悠久的古树来命名一个绘制生命之树的工具，再合适不过。

## 📜 许可证

GNU Affero General Public License v3.0，见 [`LICENSE`](LICENSE)。

## 🍎 macOS 安装说明

macOS 版还没有签名，所以 Gatekeeper 可能会提示 Biloba“已损坏”或“无法打开”。解决办法：把 `Biloba.app` 移到“应用程序”文件夹，然后在终端中运行下面的命令来允许它：

```bash
cd /Applications
xattr -dr com.apple.quarantine Biloba.app
```

之后 Biloba 就能正常打开了。

## 💬 交流群

欢迎大家加入 Biloba 微信群，反馈问题、提出建议、交流使用经验！用微信扫描下方二维码添加我的企业微信，备注“Biloba”，即可被拉入群聊。

<p align="center">
  <img src="docs/_static/wechat-qr.jpg" alt="作者的企业微信二维码" width="220">
</p>

...🧙‍♂️🧬

heyu.lin🌀qut.edu.au
