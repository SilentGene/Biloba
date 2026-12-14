import { geneRows, geneCoordinates, savedGeneIndex, prodigalIndex, geneColors } from "../../datasets/geneOrder.js";
import { sheetWindow } from "./sheetWindow.js";
import { msg, t } from "../../i18nCore.js";
// Biloba 0.6.2 local modification: spreadsheet editing for tree annotations.
const types = {
  leaf_label: [msg("Leaf Label"), "id font_size font_style font_color background_color new_label"],
  node: [msg("Node Symbol"), "id node_size shape fill border_color border_width scope"],
  branch: [msg("Branches"), "id color line_style width scope"],
  colored_range: [msg("Colored ranges"), "id range_label scope color fill_opacity show_label"],
  colored_strip: [msg("Colored strips"), "id strip_label color"],
  heatmap: [msg("Heatmap"), "id Sample_A Sample_B"],
  bar: [msg("Bar"), "id Sample_A Sample_B"],
  gene_order: [msg("Gene order"), "id Gene_A Gene_B"],
  binary: [msg("Binary matrix"), "id Gene_A Gene_B"],
  timescale: [msg("Timescale"), "id start end color short_label level"],
  MSA: [msg("Alignment"), "id sequence"],
};
const matrixTypes = new Set(["heatmap", "bar", "binary", "gene_order"]);
const sampleRows = {
  leaf_label: "Tip_A  |  12  |  Bold  |  #356638  |  —  |  Tip_A1",
  node: "Tip_A  |  6  |  Circle  |  #356638  |  #222222  |  1  |  node",
  branch: "Tip_A  |  #356638  |  dashed  |  2  |  node",
  colored_range: "Tip_A|Tip_B  |  Clade A  |  Clade  |  #356638  |  0.2  |  TRUE",
  colored_strip: "Tip_A  |  Marine  |  #356638",
  heatmap: "Tip_A  |  0.12  |  0.45",
  bar: "Tip_A  |  75  |  25",
  gene_order: "Tip_A  |  scaffold_23_1  |  scaffold_23_2",
  binary: "Tip_A  |  1  |  0",
  timescale: "Cenozoic  |  66  |  0  |  #F2F91D  |  Cz  |  1",
  MSA: "Tip_A  |  MVK-TG",
};
const toggle = ["TRUE", "FALSE"];
const cellOptions = {
  font_style: ["Normal", "Bold", "Italic", "Bold-Italic"],
  shape: ["Circle", "Triangle", "Star", "Rectangle"],
  line_style: ["solid", "dashed", "dotted"],
  show_label: toggle,
  rotate_label: toggle,
  rounded_corner: toggle,
  show_border: toggle,
  start_position: ["outside", "middle"],
};
const styleOptions = {
  colored_strip: [
    "strip_style",
    ["box", "line", "square bracket", "extended square bracket", "curly bracket"],
  ],
  heatmap: ["shape", ["rectangle", "square", "circle", "triangle", "rectangle_rounded"]],
  bar: ["bar_style", ["grouped", "stacked", "percent-stacked", "faceted"]],
  MSA: [
    "color_scheme",
    [
      "auto",
      "none",
      "clustal",
      "zappo",
      "taylor",
      "hydrophobicity",
      "helix",
      "strand",
      "turn",
      "buried",
      "nucleotide",
      "custom",
    ],
  ],
};
// Pick distinct category colors in order of first appearance, reusing supplied colors.
const categoryColors = [
  "#0072b2",
  "#e69f00",
  "#009e73",
  "#cc79a7",
  "#56b4e9",
  "#d55e00",
  "#882255",
  "#999933",
  "#332288",
  "#44aa99",
  "#aa4499",
  "#666666",
];
function colorAt(index) {
  if (index < categoryColors.length) return categoryColors[index];
  const hue = (index * 137.508) % 360;
  const light = index % 2 ? 0.43 : 0.57;
  function channel(n) {
    const k = (n + hue / 30) % 12;
    const value = light - 0.62 * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  }
  return "#" + channel(0) + channel(8) + channel(4);
}
const categoryDefaults = {
  colored_strip: ["strip_label", "color"],
  colored_range: ["range_label", "color"],
  leaf_label: ["font_style", "font_color"],
  branch: ["line_style", "color"],
  node: ["shape", "fill"],
};
function isColorColumn(key) {
  return key === "fill" || key === "color" || key.endsWith("_color") || key === "triangle_fill";
}
function pickerHex(value) {
  if (/^#[a-f0-9]{6}$/i.test(value)) return value;
  if (/^#[a-f0-9]{3}$/i.test(value)) return "#" + [...value.slice(1)].map((c) => c + c).join("");
  // Resolve other valid CSS colors for the swatch, retaining their original text in the table.
  if (value && window.CSS.supports("color", value)) {
    const context = document.createElement("canvas").getContext("2d");
    context.fillStyle = value;
    if (/^#[a-f0-9]{6}$/i.test(context.fillStyle)) return context.fillStyle;
  }
  return "#ffffff";
}
function hasData(row) {
  return row.some((value) => value?.trim());
}
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function button(text, click) {
  const el = element("button", text);
  el.type = "button";
  el.onclick = click;
  return el;
}
function dropdown(values, current, change) {
  const el = element("select");
  for (const value of new Set(["", ...values, current]))
    el.add(new window.Option(value || t("Default"), value));
  el.value = current;
  el.onchange = () => change(el.value);
  return el;
}
function field(label, input) {
  const el = element("label", label);
  input.setAttribute("aria-label", label);
  el.append(input);
  return el;
}
// Excel quotes cells containing quotes, tabs or newlines. Biloba requires single-line cells.
export function clipboardRows(text) {
  const result = [[]];
  let cell = "",
    quoted = false;
  const input = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted && ch === '"' && input[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (ch === '"' && (quoted || !cell)) quoted = !quoted;
    else if (!quoted && (ch === "\t" || ch === "\n")) {
      result[result.length - 1].push(cell);
      cell = "";
      if (ch === "\n") result.push([]);
    } else cell += ch;
  }
  if (quoted) throw Error(t("Check the quotation marks in the pasted cells"));
  result[result.length - 1].push(cell);
  if (input.endsWith("\n")) result.pop();
  if (result.some((row) => row.some((value) => /[\t\n]/.test(value))))
    throw Error(t("Remove tabs and line breaks inside cells"));
  return result;
}

export function openDatasetSheet(ctx, current, api) {
  const dialog = element("dialog", undefined, "biloba-sheet");
  dialog.setAttribute("aria-label", t("Dataset spreadsheet"));
  const css = element("style");
  css.textContent = `
.biloba-sheet{color:#27352c;background:#fff;border:1px solid #bac7bd;border-radius:12px;padding:0;width:min(940px,94vw);max-height:89vh;box-shadow:0 18px 70px #14201840;font:14px/1.45 -apple-system,system-ui,sans-serif}
.biloba-sheet::backdrop{background:transparent}
.biloba-sheet{position:fixed;box-sizing:border-box;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto}
.biloba-sheet .sheet-titlebar{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:3;background:#f3f7f3;margin:-20px -20px 0;padding:12px 18px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;border-bottom:1px solid #dce4dc}
.biloba-sheet .sheet-titlebar:active{cursor:grabbing}
.biloba-sheet .sheet-titlebar h2::before{content:"⠿";color:#799380;margin-right:9px}
.biloba-sheet .sheet-titlebar button{font-size:12px;flex-shrink:0}
.biloba-sheet.sheet-compact{width:min(440px,42vw)}
.biloba-sheet.sheet-compact .sheet-example{display:none}
.biloba-sheet.sheet-compact .sheet-grid{max-height:36vh}
.biloba-sheet .sheet-body{grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}
.biloba-sheet .sheet-actions{position:sticky;bottom:0;background:white;margin:0 -20px -20px;padding:12px 20px;border-top:1px solid #e0e7df;z-index:2}
.biloba-sheet .sheet-body{padding:20px;display:grid;gap:12px}
.biloba-sheet h2,.biloba-sheet p{margin:0}.biloba-sheet h2{font-size:19px}
.biloba-sheet button,.biloba-sheet select,.biloba-sheet input{font:inherit;color:inherit;background:white;border:1px solid #c4cec6;border-radius:5px;padding:4px 8px}
.biloba-sheet button{cursor:pointer}.biloba-sheet button:disabled{opacity:.45}
.biloba-sheet .primary{background:#376746;color:white;border-color:#376746}
.biloba-sheet .sheet-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.biloba-sheet .sheet-types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.biloba-sheet .sheet-types button{text-align:left;padding:10px}
.biloba-sheet label{display:flex;align-items:center;gap:6px}
.biloba-sheet .sheet-grid{max-height:49vh;overflow:auto;border:1px solid #cfdbd2}
.biloba-sheet table{border-collapse:separate;border-spacing:0;width:100%}
.biloba-sheet th,.biloba-sheet td{background:white;padding:0;border-right:1px solid #dce4dc;border-bottom:1px solid #dce4dc}
.biloba-sheet th{position:sticky;top:0;z-index:1;background:#e8efe8}
.biloba-sheet td input,.biloba-sheet th input,.biloba-sheet td select{min-width:96px;width:100%;box-sizing:border-box;border:0;border-radius:0;background:transparent}
.biloba-sheet td:first-child{color:#67786a;text-align:center;padding:1px 6px;font-size:12px}
.biloba-sheet .sheet-note{color:#57665b;font-size:13px}.biloba-sheet [role=alert]{color:#a32d20;white-space:pre-wrap}.biloba-sheet [role=alert]:empty{display:none}
.biloba-sheet .sheet-body{min-width:0}
.biloba-sheet .sheet-grid{min-width:0;overflow-anchor:none}
.biloba-sheet .sheet-grid td{position:relative}
.biloba-sheet .sheet-grid td,.biloba-sheet .sheet-grid th{height:32px;box-sizing:border-box}
.biloba-sheet td .sheet-value{display:block;padding-right:12px;height:30px}
.biloba-sheet td .with-swatch{padding-left:30px;min-width:120px}
.biloba-sheet td input.sheet-swatch{position:absolute;top:4px;left:4px;width:22px;min-width:22px;height:23px;padding:0;cursor:pointer}
.biloba-sheet .sheet-grid .sheet-handle{position:absolute;bottom:0;right:0;width:9px;height:9px;padding:0;background:#34724a;border:1px solid white;border-radius:0;opacity:0;cursor:crosshair}
.biloba-sheet td:focus-within,.biloba-sheet td:hover{box-shadow:inset 0 0 0 1px #508561}
.biloba-sheet td:focus-within .sheet-handle,.biloba-sheet td:hover .sheet-handle{opacity:1}
.biloba-sheet .sheet-grid .sheet-space td{padding:0;border:0;box-shadow:none}
.biloba-sheet .sheet-color-tools:empty{display:none}
.biloba-sheet .sheet-color-tools{background:#f5f8f4;padding:6px 9px;border-radius:5px}
.biloba-sheet .sheet-tools input[type=number]{width:6em}

`;
  const titleBar = sheetWindow(dialog);
  const body = element("div", undefined, "sheet-body");
  const error = element("p");
  error.setAttribute("role", "alert");
  dialog.append(css, body);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.showModal();
  const close = () => dialog.close();
  function choose() {
    body.replaceChildren(titleBar(t("New dataset"), false));
    const choices = element("div", undefined, "sheet-types");
    for (const [root, [label]] of Object.entries(types))
      choices.append(button(t(label) + " · " + root, () => edit(root)));
    const tools = element("div", undefined, "sheet-tools");
    tools.append(
      button(ctx.t("Import dataset") + "…", () => {
        close();
        ctx.openDatasetFiles();
      }),
      button(t("Cancel"), close),
    );
    body.append(choices, tools);
  }
  function edit(root) {
    const [label, header] = types[root];
    let headers = header.split(" "),
      rows = [],
      start = 0;
    const original = current ? api.editable(current) : "";
    const config = original ? api.table(original, root) : {};
    const comments = [];
    if (current) {
      if (root === "MSA") {
        rows = api.fasta(config.data).map((row) => [row.id, row.sequence]);
        comments.push(...config.data.split(/\r?\n/).filter((line) => line.trim().startsWith("#")));
      } else {
        const sep = config.sep || "\\s";
        const lines = api
          .upgrade(config.data, sep)
          .split(/\r?\n/)
          .filter((line) => line.trim());
        const records = [];
        for (const line of lines) {
          if (line.trim().startsWith("#")) comments.push(line);
          else records.push(api.split(line, sep));
        }
        headers = records.shift() || headers;
        rows = records;
      }
    }
    const blankRows = current ? 1 : 8;
    for (let i = 0; i < blankRows; i++) rows.push(Array(headers.length).fill(""));
    const rowHeight = 32,
      windowSize = 60;
    const defaults = categoryDefaults[root];
    let groupKey = defaults?.[0],
      paintKey = defaults?.[1],
      syncGroup = false;
    const colors = element("div", undefined, "sheet-tools sheet-color-tools");
    const notice = element("span", undefined, "sheet-note");
    notice.setAttribute("role", "status");
    const name = element("input");
    name.value = config.name || current?.name || t(label);
    const metadata = { ...config };
    const top = element("div", undefined, "sheet-tools");
    top.append(field(t("Name"), name));
    let geneIndex, loadingGenes = false;
    if (root === "gene_order") {
      geneIndex = savedGeneIndex(config.coordinates);
      const status = element("span", geneIndex.size ? t("Saved coordinates") + " · " + geneIndex.size : "", "sheet-note");
      let reading = 0;
      function fileButton(label, accept, read, multiple = false) {
        const input = element("input");
        input.type = "file";
        input.hidden = true;
        input.accept = accept;
        input.multiple = multiple;
        const control = button(label, () => input.click());
        input.onchange = async () => {
          const files = [...input.files];
          if (!files.length) return;
          input.value = "";
          error.textContent = "";
          control.disabled = true;
          reading++;
          saveButton.disabled = true;
          try {
            await read(files);
            schedulePreview();
          } catch (problem) {
            error.textContent = problem.message;
          } finally {
            control.disabled = false;
            saveButton.disabled = --reading > 0;
          }
        };
        top.append(input, control);
      }
      fileButton(t("Import TSV"), ".tsv,.txt", async ([file]) => {
        const data = clipboardRows((await file.text()).replace(/^\uFEFF/,"")).filter(r=>r.some(v=>v.trim()));
        const fields = data.shift()?.map(v=>v.trim());
        if (fields?.[0]?.toLowerCase() !== "id" || fields.length < 2 || !data.length ||
            fields.some(v=>!v) || new Set(fields.map(v=>v.toLowerCase())).size !== fields.length)
          throw Error(t("Start with id, then one unique column per gene."));
        if (data.some(r=>r.slice(fields.length).some(Boolean))) throw Error(t("Check the column headers and order"));
        const palette = seriesColors();
        const oldColors = new Map(headers.slice(1).map((key,i)=>[key,palette[i]]));
        headers = fields;
        rows = [...data, Array(headers.length).fill("")];
        metadata.color_palette = fields.slice(1).map((key,i)=>oldColors.get(key)||colorAt(i));
        start = 0;
        grid.scrollTop = 0;
        configureColors();
        draw();
      });
      fileButton(t("Load Prodigal FASTA"), ".faa,.ffn,.fna,.fa,.fasta,.fas,.txt", async files => {
        loadingGenes = true;
        status.textContent = "…";
        try {
          const next = new Map();
          for (const f of files) await prodigalIndex(f,next);
          geneIndex = next;
          status.textContent = files.map(f=>f.name).join(", ")+" · "+geneIndex.size;
        } finally {
          loadingGenes = false;
          if (status.textContent === "…") status.textContent = geneIndex.size ? t("Saved coordinates") + " · " + geneIndex.size : "";
        }
      }, true);
      const shape = element("select");
      for (const [key, text] of [["block", t("Block arrow")], ["swallowtail", t("Swallowtail arrow")],
        ["thin", t("Thin arrow")], ["none", t("No arrow")]]) shape.add(new window.Option(text, key));
      shape.value = metadata.arrow_style || "block";
      shape.onchange = () => { metadata.arrow_style = shape.value; };
      top.append(field(t("Arrow style"), shape), status);
    }
    if (styleOptions[root]) {
      const [key, enumValues] = styleOptions[root];
      top.append(
        field(
          key,
          dropdown(enumValues, String(metadata[key] ?? ""), (value) => {
            if (value) metadata[key] = value;
            else delete metadata[key];
          }),
        ),
      );
    }
    const grid = element("div", undefined, "sheet-grid");
    const tools = element("div", undefined, "sheet-tools");
    const tally = element("span", undefined, "sheet-note");
    const jump = element("input");
    jump.type = "number";
    jump.min = "1";
    jump.placeholder = t("Row number");
    function goToRow(index, column) {
      const target = Math.max(0, Math.min(rows.length - 1, index));
      start = Math.min(Math.max(0, target - 12), Math.max(0, rows.length - windowSize));
      draw();
      grid.scrollTop = target * rowHeight;
      if (column !== undefined)
        grid.querySelector(`[data-row="${target}"][data-column="${column}"]`)?.focus({ preventScroll: true });
    }
    jump.onkeydown = (e) => {
      if (e.key === "Enter" && jump.value) goToRow(Number(jump.value) - 1);
    };
    tools.append(
      button(t("Add row"), () => {
        rows.push([]);
        goToRow(rows.length - 1, 0);
      }),
    );
    if (matrixTypes.has(root))
      tools.append(
        button(t("Add column"), () => {
          headers.push("Field_" + headers.length);
          configureColors();
          draw();
        }),
      );
    tools.append(
      tally,
      field(t("Go to row"), jump),
      button(t("Go"), () => {
        if (jump.value) goToRow(Number(jump.value) - 1);
      }),
      notice,
    );
    grid.onscroll = () => {
      const first = Math.floor(grid.scrollTop / rowHeight);
      const desired = Math.max(0, Math.min(first - 12, rows.length - windowSize));
      if (Math.abs(desired - start) < 8 && first >= start && first + 24 <= start + windowSize) return;
      if (desired !== start) {
        start = desired;
        draw();
      }
    };
    let activeSeries = 0;
    function seriesColors() {
      const old = metadata.color_palette;
      if (root === "gene_order" && current) return geneColors({columns:headers.slice(1),config:{gene:metadata}});
      const legacy =
        root === "bar"
          ? ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728"]
          : ["#f8766d", "#d89000", "#39b600", "#00bfc4"];
      return headers
        .filter((k) => k.toLowerCase() !== "id")
        .map((_, i) => {
          if (old?.length && (current || i < old.length)) return old[i % old.length];
          return current ? legacy[i % legacy.length] : colorAt(i);
        });
    }
    function matrixColors() {
      if (root === "heatmap") {
        for (const [key, label, fallback] of [
          ["color_min", t("Low"), "#daead2"],
          ["color_mid", t("Middle"), "#ffffff"],
          ["color_max", t("High"), current?.color || "#c10077"],
        ]) {
          const swatch = element("input");
          swatch.type = "color";
          swatch.value = pickerHex(metadata[key] || fallback);
          swatch.oninput = () => {
            metadata[key] = swatch.value;
          };
          swatch.onchange = swatch.oninput;
          colors.append(field(label, swatch));
        }
        colors.append(
          button(t("Clear middle color"), () => {
            delete metadata.color_mid;
            configureColors();
          }),
        );
      } else {
        const names = headers.filter((k) => k.toLowerCase() !== "id");
        if (!names.length) return;
        activeSeries = Math.min(activeSeries, names.length - 1);
        const select = element("select"),
          swatch = element("input");
        names.forEach((key, i) => select.add(new window.Option(key, String(i))));
        select.value = String(activeSeries);
        swatch.type = "color";
        const refresh = () => {
          swatch.value = pickerHex(seriesColors()[activeSeries]);
        };
        select.onchange = () => {
          activeSeries = Number(select.value);
          refresh();
        };
        swatch.oninput = () => {
          const palette = seriesColors();
          palette[activeSeries] = swatch.value;
          metadata.color_palette = palette;
        };
        swatch.onchange = swatch.oninput;
        refresh();
        colors.append(
          field(t("Data column"), select),
          field(t("Column color"), swatch),
          button(t("Color by column"), () => {
            metadata.color_palette = names.map((_, i) => colorAt(i));
            refresh();
          }),
        );
      }
    }
    function configureColors() {
      colors.replaceChildren();
      if (matrixTypes.has(root)) {
        matrixColors();
        return;
      }
      if (!defaults) return;
      const targets = headers.filter((k) => isColorColumn(k.toLowerCase()));
      const groups = headers.filter((k) => !targets.includes(k));
      if (!targets.length || !groups.length) return;
      if (!groups.includes(groupKey))
        groupKey = groups.find((k) => k.toLowerCase() === defaults[0]) || groups[0];
      if (!targets.includes(paintKey))
        paintKey = targets.find((k) => k.toLowerCase() === defaults[1]) || targets[0];
      function selectKey(choices, selected, callback) {
        const select = element("select");
        choices.forEach((key) => select.add(new window.Option(key, key)));
        select.value = selected;
        select.onchange = () => callback(select.value);
        return select;
      }
      const sync = element("input");
      sync.type = "checkbox";
      sync.checked = syncGroup;
      sync.onchange = () => {
        syncGroup = sync.checked;
      };
      colors.append(
        field(
          t("Group by"),
          selectKey(groups, groupKey, (v) => {
            groupKey = v;
          }),
        ),
        field(
          t("Color column"),
          selectKey(targets, paintKey, (v) => {
            paintKey = v;
          }),
        ),
        button(t("Fill missing colors"), () => {
          const count = applyColors();
          draw();
          notice.textContent = t("Colored {count} rows", { count });
        }),
        button(t("Reassign colors"), () => {
          const count = applyColors(true);
          draw();
          notice.textContent = t("Colored {count} rows", { count });
        }),
        field(t("Link colors within group"), sync),
      );
    }
    function applyColors(replace = false, targetRows = rows) {
      const g = headers.indexOf(groupKey),
        c = headers.indexOf(paintKey);
      if (g < 0 || c < 0) return 0;
      const known = new Map(),
        used = new Set();
      for (const row of targetRows) {
        const tag = row[g]?.trim(),
          color = row[c]?.trim();
        if (!replace && tag && color) {
          if (!known.has(tag)) known.set(tag, color);
          used.add(color.toLowerCase());
        }
      }
      let index = 0,
        count = 0;
      for (const row of targetRows) {
        const tag = row[g]?.trim();
        if (!tag || (!replace && row[c]?.trim())) continue;
        if (!known.has(tag)) {
          let color;
          do {
            color = colorAt(index++);
          } while (used.has(color));
          known.set(tag, color);
          used.add(color);
        }
        row[c] = known.get(tag);
        count++;
      }
      return count;
    }
    function autoColors(targetRows = rows) {
      if (root === "colored_strip" || root === "colored_range") return applyColors(false, targetRows);
      return 0;
    }
    function fillDown(i, j) {
      const source = rows[i][j] ?? "";
      let count = 0;
      for (let n = i + 1; n < rows.length; n++) {
        if (!hasData(rows[n])) continue;
        rows[n][j] = source;
        count++;
      }
      draw();
      notice.textContent = t("Filled {count} rows", { count });
    }
    function commitColor(i, j, value) {
      rows[i][j] = value;
      const g = headers.indexOf(groupKey);
      const group = rows[i][g]?.trim();
      if (syncGroup && headers[j] === paintKey && group) {
        for (const row of rows) if (row[g]?.trim() === group) row[j] = value;
        for (const input of grid.querySelectorAll(`.sheet-value[data-column="${j}"]`)) {
          const row = rows[Number(input.dataset.row)];
          input.value = row[j] || "";
          const swatch = input.parentElement.querySelector(".sheet-swatch");
          if (swatch) swatch.value = pickerHex(input.value);
        }
      }
    }
    function paste(event, row, column) {
      const text = event.clipboardData.getData("text/plain");
      if (!text) return;
      event.preventDefault();
      try {
        let block = clipboardRows(text);
        const first = block[0] || [];
        const hasHeader = column === 0 && row <= 0 && first.some((v) => v.trim().toLowerCase() === "id");
        if (row === -1 || hasHeader) {
          if (root === "MSA" && first.map((v) => v.toLowerCase()).join("\t") !== "id\tsequence")
            throw Error(t("Use id and sequence as the alignment headers"));
          if (column === 0 && hasHeader) {
            if (current || rows.some((r) => r.some(Boolean))) {
              if (
                first.length > headers.length ||
                first.some((v, i) => v.toLowerCase() !== headers[i].toLowerCase())
              )
                throw Error(t("Check the column headers and order"));
            } else {
              headers = first.map((v) => v.trim());
              // Keep the color destination available for a two-column ID/category clipboard.
              if (
                defaults &&
                headers.some((k) => k.toLowerCase() === defaults[0]) &&
                !headers.some((k) => k.toLowerCase() === defaults[1])
              )
                headers.push(defaults[1]);
            }
          } else
            first.forEach((v, i) => {
              headers[column + i] = v.trim();
            });
          block = block.slice(1);
          row = 0;
        }
        const width = block.reduce((max, r) => Math.max(max, column + r.length), headers.length);
        if (width > headers.length && !matrixTypes.has(root))
          throw Error(t("Check the column headers and order"));
        while (headers.length < width) headers.push("Field_" + headers.length);
        block.forEach((values, i) => {
          const target = (rows[row + i] ??= []);
          values.forEach((value, j) => {
            target[column + j] = value;
          });
        });
        configureColors();
        const colored = autoColors();
        notice.textContent =
          t("Pasted {count} rows", { count: block.length }) +
          (colored ? " · " + t("Colored {count} rows", { count: colored }) : "");
        error.textContent = "";
        draw();
      } catch (problem) {
        error.textContent = problem.message;
      }
    }
    function draw() {
      const table = element("table"),
        head = table.createTHead().insertRow();
      head.append(element("th", "#"));
      headers.forEach((key, j) => {
        const th = element("th"),
          input = element("input");
        input.value = key;
        input.readOnly = !matrixTypes.has(root) || key.toLowerCase() === "id";
        input.setAttribute("aria-label", t("Column {number}", { number: j + 1 }));
        input.onchange = () => {
          headers[j] = input.value.trim();
          configureColors();
        };
        input.onpaste = (e) => paste(e, -1, j);
        th.append(input);
        head.append(th);
      });
      head.append(element("th", ""));
      const tbody = table.createTBody();
      start = Math.min(Math.max(0, start), Math.max(0, rows.length - windowSize));
      function spacer(count) {
        if (!count) return;
        const tr = tbody.insertRow();
        tr.className = "sheet-space";
        tr.setAttribute("aria-hidden", "true");
        const cell = tr.insertCell();
        cell.colSpan = headers.length + 2;
        cell.style.height = count * rowHeight + "px";
      }
      spacer(start);
      rows.slice(start, start + windowSize).forEach((values, offset) => {
        const i = start + offset,
          tr = tbody.insertRow();
        tr.insertCell().textContent = String(i + 1);
        headers.forEach((key, j) => {
          const value = values[j] ?? "";
          const col = key.toLowerCase();
          let options = matrixTypes.has(root) ? null : cellOptions[col];
          if (!matrixTypes.has(root) && col === "scope")
            options = root === "colored_range" ? ["Label", "Clade", "Full"] : ["node", "clade"];
          if (root === "binary" && col !== "id") options = ["1", "0", "-1"];
          const td = tr.insertCell();
          const set = (v) => {
            values[j] = v;
          };
          const control = options ? dropdown(options, value, set) : element("input");
          if (!options) {
            control.value = value;
            control.oninput = () => set(control.value);
          }
          control.className = "sheet-value";
          control.dataset.row = String(i);
          control.dataset.column = String(j);
          td.append(control);
          if (defaults && isColorColumn(col)) {
            const swatch = element("input");
            swatch.type = "color";
            swatch.className = "sheet-swatch";
            swatch.setAttribute("aria-label", t("Color") + " " + key + " " + (i + 1));
            swatch.value = pickerHex(value);
            control.classList.add("with-swatch");
            control.oninput = () => {
              set(control.value);
              swatch.value = pickerHex(control.value);
            };
            control.onchange = () => commitColor(i, j, control.value);
            swatch.oninput = () => {
              control.value = swatch.value;
              commitColor(i, j, swatch.value);
            };
            swatch.onchange = swatch.oninput;
            td.append(swatch);
          }
          control.setAttribute("aria-label", key + " " + (i + 1));
          control.onpaste = (e) => paste(e, i, j);
          control.onkeydown = (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const target = Math.max(0, i + (e.shiftKey ? -1 : 1));
            if (!rows[target]) rows.push([]);
            goToRow(target, j);
          };
          const handle = button("", () => {});
          handle.className = "sheet-handle";
          handle.tabIndex = -1;
          handle.title = t("Fill down");
          handle.setAttribute("aria-label", t("Fill down") + " " + key + " " + (i + 1));
          handle.onmousedown = (e) => e.preventDefault();
          handle.ondblclick = (e) => {
            e.preventDefault();
            fillDown(i, j);
          };
          td.append(handle);
        });
        tr.insertCell().append(
          button("×", () => {
            rows.splice(i, 1);
            if (!rows.length) rows.push([]);
            draw();
          }),
        );
      });
      spacer(Math.max(0, rows.length - start - windowSize));
      grid.replaceChildren(table);
      tally.textContent = t("{count} rows", { count: rows.length });
      jump.max = String(rows.length);
    }
    function readDraft() {
      const title = name.value.trim();
      if (!title) throw Error(t("Enter a dataset name"));
      const keys = headers.map((v) => v.trim());
      if (keys.some((k) => !k) || new Set(keys.map((k) => k.toLowerCase())).size !== keys.length)
        throw Error(t("Column names must be unique and nonempty"));
      const id = keys.findIndex((k) => k.toLowerCase() === "id");
      if (id < 0) throw Error(t("A column named id is required"));
      // Auto-fill a copy so a preview never changes cells the user is still editing.
      const sourceRows = (root === "colored_strip" || root === "colored_range")
        ? rows.map((row) => row.slice()) : rows;
      autoColors(sourceRows);
      const data = sourceRows.filter((row) => row.some((cell) => cell?.trim()));
      if (!data.length) throw Error(t("Enter at least one row"));
      const missing = rows.findIndex((row) => row.some((cell) => cell?.trim()) && !row[id]?.trim());
      if (missing >= 0) throw Error(t("Missing id in row {row}", { row: missing + 1 }));
      if (data.some((row) => row.length > keys.length && row.slice(keys.length).some(Boolean)))
        throw Error(t("Check the column headers and order"));
      const lines =
        root === "MSA"
          ? data.map((row) => ">" + row[id] + "\n" + (row[1] || ""))
          : [keys.join("\t"), ...data.map((row) => keys.map((_, j) => row[j] ?? "").join("\t"))];
      const content = [...comments, ...lines].join("\n");
      const settings = { ...metadata, name: title };
      if ((root === "bar" || root === "binary") && !current) settings.color_palette = seriesColors();
      if (root === "gene_order") {
        if (loadingGenes || !geneIndex.size) throw Error(t("Select a Prodigal FASTA file."));
        const parsed = geneRows({text:lines.join("\n"),sep:"\t"}, (_,record,message) =>
          Error(t("Line {line}",{line:record.lineNumber})+" · "+message), geneIndex);
        if (!parsed.rows.some(r=>r.genes.length)) throw Error(t("Enter at least one row"));
        settings.coordinates = geneCoordinates(parsed.rows.flatMap(r=>r.genes));
        settings.color_palette = seriesColors();
      }
      if (root !== "MSA") settings.sep = "\t";
      delete settings.data;
      let source =
        [
          "[[dataset." + root + "]]",
          ...Object.entries(settings).map(
            ([key, val]) =>
              (/^[a-zA-Z0-9_-]+$/.test(key) ? key : JSON.stringify(key)) + " = " + api.value(val),
          ),
          "data = " + api.block(content),
        ].join("\n") + "\n";
      if (original) {
        // Keep comments and original formatting outside the data when editing ordinary TOML blocks.
        try {
          const marker = "sheet-" + crypto.randomUUID();
          let preserved = api.replaceBody(original, marker);
          for (const key of [
            "name",
            "sep",
            styleOptions[root]?.[0],
            "color_palette",
            "arrow_style",
            "coordinates",
            "color_min",
            "color_mid",
            "color_max",
          ].filter(Boolean)) {
            if (config[key] === settings[key]) continue;
            const assignment = new RegExp("^([ \\t]*)" + key + "[ \\t]*=.*$", "m");
            const value = settings[key];
            const line = value === undefined ? "" : key + " = " + api.value(value);
            if (assignment.test(preserved)) preserved = preserved.replace(assignment, () => line);
            else if (line)
              preserved = preserved.replace(/^(\s*\[\[dataset\.[^\n]+)$/m, (match) => match + "\n" + line);
          }
          const candidate = api.replaceBody(preserved, content);
          const check = api.table(candidate, root);
          if (
            Object.keys({ ...metadata, ...settings, ...config }).every(
              (k) => k === "data" || JSON.stringify(check[k]) === JSON.stringify(settings[k]),
            )
          )
            source = candidate;
        } catch {
          /* Single-line data assignments use the parsed settings above. */
        }
      }
      if (!ctx.tree) throw Error(t("Open a tree first"));
      return { title, source };
    }

    const previewId = current?.id || crypto.randomUUID();
    let timer;
    function schedulePreview() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!dialog.open || !preview.checked) return;
        try {
          const { source } = readDraft();
          ctx.setDatasetPreview(api.preview(source, previewId));
          previewStatus.textContent = "";
        } catch (problem) {
          if (root === "gene_order") {
            previewStatus.textContent = rows.some(r=>r.some(Boolean)) ? problem.message : "";
            ctx.setDatasetPreview(null);
            return;
          }
          // Incomplete numbers, colors or rows should not clear the last valid rendering.
          previewStatus.textContent = t("Preview paused");
        }
      }, 180);
    }
    const preview = element("input");
    preview.type = "checkbox";
    preview.checked = true;
    const previewStatus = element("span", undefined, "sheet-note");
    previewStatus.setAttribute("role", "status");
    preview.onchange = () => {
      if (preview.checked) schedulePreview();
      else {
        window.clearTimeout(timer);
        ctx.setDatasetPreview(null);
        previewStatus.textContent = "";
      }
    };
    for (const type of ["input", "change", "paste", "click", "dblclick"]) {
      body.addEventListener(type, (event) => {
        if (!preview.checked || event.target === preview || event.target === jump) return;
        if (type === "click" && !event.target.closest("button")) return;
        if (!event.target.closest(".sheet-titlebar, .sheet-actions")) schedulePreview();
      });
    }
    dialog.addEventListener("close", () => {
      window.clearTimeout(timer);
      ctx.setDatasetPreview(null);
    }, { once: true });

    async function save() {
      try {
        const { title, source } = readDraft();
        saveButton.disabled = true;
        if (current) {
          const { dataset } = api.apply(current, source, ctx.tree);
          const match = api.matches(dataset, ctx.tree);
          Object.assign(dataset, {
            matched: match.matched,
            skipped: match.unmatched,
            unmatchedRows: match.unmatchedRows,
          });
          ctx.updateEditor((present) => ({
            ...present,
            datasets: present.datasets.map((item) => (item.id === current.id ? dataset : item)),
          }));
          ctx.setStatus(
            title + " · " + t("Matched {matched}/{total}", { matched: match.matched, total: match.total }),
          );
        } else {
          await ctx.importPayloads([{ name: title + ".toml", ext: "toml", content: source }], "dataset");
        }
        close();
      } catch (problem) {
        error.textContent = problem.message;
        saveButton.disabled = false;
      }
    }
    const actions = element("div", undefined, "sheet-tools sheet-actions"),
      saveButton = button(t("Save to tree"), save);
    saveButton.className = "primary";
    actions.append(saveButton, button(t("Cancel"), close), field(t("Live preview"), preview), previewStatus);
    error.textContent = "";
    body.replaceChildren(
      titleBar((current ? t("Edit") : t("Create")) + " · " + t(label)),
      top,
      colors,
      element(
        "p",
        root === "gene_order" ? t("Paste or import a TSV. Use one tip per row and one gene per column. Enter short IDs from the same contig. Separate copies with a semicolon.") :
        t("Paste cells with an optional header. Double-click the fill handle to copy a value down."),
        "sheet-note",
      ),
      element("p", t("Example") + " · " + sampleRows[root], "sheet-note sheet-example"),
      grid,
      tools,
      error,
      actions,
    );
    configureColors();
    draw();
  }
  try {
    if (current) edit(api.roots[current.type]);
    else choose();
  } catch (problem) {
    body.replaceChildren(
      element("p", problem.message),
      button(t("Open text editor"), () => {
        close();
        ctx.openDatasetEditor(current);
      }),
      button(t("Close"), close),
    );
  }
}
