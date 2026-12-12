// Biloba 0.6.2 local modification: spreadsheet editing for tree annotations.
const types = {
  leaf_label: ["叶标签", "id font_size font_style font_color background_color new_label"],
  node: ["节点符号", "id node_size shape fill border_color border_width scope"],
  branch: ["分支样式", "id color line_style width scope"],
  colored_range: ["分支背景", "id range_label scope color fill_opacity show_label"],
  colored_strip: ["分类色带", "id strip_label color"],
  heatmap: ["热图", "id Sample_A Sample_B"],
  bar: ["柱状图", "id Sample_A Sample_B"],
  binary: ["二元矩阵", "id Gene_A Gene_B"],
  MSA: ["多序列比对", "id sequence"]
};
const matrixTypes = new Set(["heatmap", "bar", "binary"]);
const sampleRows = {
  leaf_label: "Tip_A  |  12  |  Bold  |  #356638  |  留空  |  新标签",
  node: "Tip_A  |  6  |  Circle  |  #356638  |  #222222  |  1  |  node",
  branch: "Tip_A  |  #356638  |  dashed  |  2  |  node",
  colored_range: "Tip_A|Tip_B  |  类群 A  |  Clade  |  #356638  |  0.2  |  TRUE",
  colored_strip: "Tip_A  |  海水  |  #356638",
  heatmap: "Tip_A  |  0.12  |  0.45",
  bar: "Tip_A  |  75  |  25",
  binary: "Tip_A  |  1  |  0",
  MSA: "Tip_A  |  MVK-TG （所有序列等长）"
};
const toggle = ["TRUE", "FALSE"];
const cellOptions = {
  font_style: ["Normal", "Bold", "Italic", "Bold-Italic"],
  shape: ["Circle", "Triangle", "Star", "Rectangle"],
  line_style: ["solid", "dashed", "dotted"],
  show_label: toggle, rotate_label: toggle, rounded_corner: toggle, show_border: toggle,
  start_position: ["outside", "middle"]
};
const styleOptions = {
  colored_strip: ["strip_style", ["box", "line", "square bracket", "extended square bracket", "curly bracket"]],
  heatmap: ["shape", ["rectangle", "square", "circle", "triangle", "rectangle_rounded"]],
  bar: ["bar_style", ["grouped", "stacked", "percent-stacked", "faceted"]],
  MSA: ["color_scheme", ["auto", "none", "clustal", "zappo", "taylor", "hydrophobicity", "helix", "strand", "turn", "buried", "nucleotide", "custom"]]
};
// Pick distinct category colors in order of first appearance, reusing supplied colors.
const categoryColors = ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00", "#882255", "#999933", "#332288", "#44aa99", "#aa4499", "#666666"];
function colorAt(index) {
  if (index < categoryColors.length) return categoryColors[index];
  const hue = (index * 137.508) % 360;
  const light = index % 2 ? 0.43 : 0.57;
  function channel(n) {
    const k = (n + hue / 30) % 12;
    const value = light - 0.62 * Math.min(light, 1-light) * Math.max(-1, Math.min(k-3, 9-k, 1));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  }
  return "#" + channel(0) + channel(8) + channel(4);
}
const categoryDefaults = {
  colored_strip: ["strip_label", "color"], colored_range: ["range_label", "color"],
  leaf_label: ["font_style", "font_color"], branch: ["line_style", "color"], node: ["shape", "fill"]
};
function isColorColumn(key) {
  return key === "fill" || key === "color" || key.endsWith("_color") || key === "triangle_fill";
}
function pickerHex(value) {
  if (/^#[a-f0-9]{6}$/i.test(value)) return value;
  if (/^#[a-f0-9]{3}$/i.test(value)) return "#" + [...value.slice(1)].map(c=>c+c).join("");
  // Resolve other valid CSS colors for the swatch, retaining their original text in the table.
  if (value && window.CSS.supports("color", value)) {
    const context = document.createElement("canvas").getContext("2d");
    context.fillStyle = value;
    if (/^#[a-f0-9]{6}$/i.test(context.fillStyle)) return context.fillStyle;
  }
  return "#ffffff";
}
function hasData(row) { return row.some(value => value?.trim()); }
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
  for (const value of new Set(["", ...values, current])) el.add(new window.Option(value || "默认", value));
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
  let cell = "", quoted = false;
  const input = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted && ch === '"' && input[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"' && (quoted || !cell)) quoted = !quoted;
    else if (!quoted && (ch === "\t" || ch === "\n")) {
      result[result.length - 1].push(cell);
      cell = "";
      if (ch === "\n") result.push([]);
    } else cell += ch;
  }
  if (quoted) throw Error("粘贴内容的引号没有闭合。");
  result[result.length - 1].push(cell);
  if (input.endsWith("\n")) result.pop();
  if (result.some(row => row.some(value => /[\t\n]/.test(value)))) throw Error("单个单元格内含有换行或制表符，请在 Excel 中拆分后粘贴。");
  return result;
}

export function openDatasetSheet(ctx, current, api) {
  const dialog = element("dialog", undefined, "biloba-sheet");
  dialog.setAttribute("aria-label", "Dataset 表格编辑器");
  const css = element("style");
  css.textContent = `
.biloba-sheet{color:#27352c;background:#fff;border:1px solid #bac7bd;border-radius:12px;padding:0;width:min(940px,94vw);max-height:89vh;box-shadow:0 18px 70px #14201840;font:14px/1.45 -apple-system,system-ui,sans-serif}
.biloba-sheet::backdrop{background:#1c292851}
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
  const body = element("div", undefined, "sheet-body");
  const error = element("p");
  error.setAttribute("role", "alert");
  dialog.append(css, body);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), {once:true});
  dialog.addEventListener("keydown", event => event.stopPropagation());
  dialog.showModal();
  const close = () => dialog.close();
  function choose() {
    body.replaceChildren(element("h2", "新建 dataset"));
    const choices = element("div", undefined, "sheet-types");
    for (const [root, [label]] of Object.entries(types)) choices.append(button(label + " · " + root, () => edit(root)));
    const tools = element("div", undefined, "sheet-tools");
    tools.append(button(ctx.t("Import dataset") + "…", () => {close(); ctx.openDatasetFiles();}), button("取消", close));
    body.append(choices, tools);
  }
  function edit(root) {
    const [label, header] = types[root];
    let headers = header.split(" "), rows = [], start = 0;
    const original = current ? api.editable(current) : "";
    const config = original ? api.table(original, root) : {};
    const comments = [];
    if (current) {
      if (root === "MSA") {
        rows = api.fasta(config.data).map(row => [row.id, row.sequence]);
        comments.push(...config.data.split(/\r?\n/).filter(line => line.trim().startsWith("#")));
      } else {
        const sep = config.sep || "\\s";
        const lines = api.upgrade(config.data, sep).split(/\r?\n/).filter(line => line.trim());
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
    const rowHeight = 32, windowSize = 60;
    const defaults = categoryDefaults[root];
    let groupKey = defaults?.[0], paintKey = defaults?.[1], syncGroup = false;
    const colors = element("div", undefined, "sheet-tools sheet-color-tools");
    const notice = element("span", undefined, "sheet-note");
    notice.setAttribute("role", "status");
    const name = element("input");
    name.value = config.name || current?.name || label;
    const metadata = {...config};
    const top = element("div", undefined, "sheet-tools");
    top.append(field("名称", name));
    if (styleOptions[root]) {
      const [key, enumValues] = styleOptions[root];
      top.append(field(key, dropdown(enumValues, String(metadata[key] ?? ""), value => {
        if (value) metadata[key] = value; else delete metadata[key];
      })));
    }
    const grid = element("div", undefined, "sheet-grid");
    const tools = element("div", undefined, "sheet-tools");
    const tally = element("span", undefined, "sheet-note");
    const jump = element("input");
    jump.type = "number"; jump.min = "1"; jump.placeholder = "行号";
    function goToRow(index, column) {
      const target = Math.max(0, Math.min(rows.length-1, index));
      start = Math.min(Math.max(0, target-12), Math.max(0,rows.length-windowSize));
      draw();
      grid.scrollTop = target * rowHeight;
      if (column !== undefined) grid.querySelector(`[data-row="${target}"][data-column="${column}"]`)?.focus({preventScroll:true});
    }
    jump.onkeydown = e => {if (e.key === "Enter" && jump.value) goToRow(Number(jump.value)-1);};
    tools.append(button("＋ 行", () => {rows.push([]); goToRow(rows.length-1,0);}));
    if (matrixTypes.has(root)) tools.append(button("＋ 列", () => {headers.push("Field_" + headers.length); configureColors(); draw();}));
    tools.append(tally, field("跳至",jump),button("前往",()=>{if(jump.value) goToRow(Number(jump.value)-1);}),notice);
    grid.onscroll = () => {
      const first = Math.floor(grid.scrollTop/rowHeight);
      const desired = Math.max(0,Math.min(first-12,rows.length-windowSize));
      if (Math.abs(desired-start) < 8 && first >= start && first+24 <= start+windowSize) return;
      if (desired !== start) {start=desired; draw();}
    };
    let activeSeries=0;
    function seriesColors() {
      const old=metadata.color_palette;
      const legacy=root==="bar" ? ["#1f77b4","#ff7f0e","#2ca02c","#d62728"] : ["#f8766d","#d89000","#39b600","#00bfc4"];
      return headers.filter(k=>k.toLowerCase()!=="id").map((_,i)=>{
        if(old?.length && (current || i<old.length)) return old[i%old.length];
        return current ? legacy[i%legacy.length] : colorAt(i);
      });
    }
    function matrixColors() {
      if(root==="heatmap") {
        for(const [key,label,fallback] of [["color_min","低值","#daead2"],["color_mid","中值","#ffffff"],["color_max","高值",current?.color || "#c10077"]]) {
          const swatch=element("input");swatch.type="color";swatch.value=pickerHex(metadata[key] || fallback);
          swatch.oninput=()=>{metadata[key]=swatch.value;};
          swatch.onchange=swatch.oninput;
          colors.append(field(label,swatch));
        }
        colors.append(button("清除中值色",()=>{delete metadata.color_mid;configureColors();}));
      } else {
        const names=headers.filter(k=>k.toLowerCase()!=="id");
        if (!names.length) return;
        activeSeries=Math.min(activeSeries,names.length-1);
        const select=element("select"), swatch=element("input");
        names.forEach((key,i)=>select.add(new window.Option(key,String(i))));
        select.value=String(activeSeries);swatch.type="color";
        const refresh=()=>{swatch.value=pickerHex(seriesColors()[activeSeries]);};
        select.onchange=()=>{activeSeries=Number(select.value);refresh();};
        swatch.oninput=()=>{const palette=seriesColors();palette[activeSeries]=swatch.value;metadata.color_palette=palette;};
        swatch.onchange=swatch.oninput;
        refresh();
        colors.append(field("数据列",select),field("列颜色",swatch),button("按列自动配色",()=>{
          metadata.color_palette=names.map((_,i)=>colorAt(i));refresh();
        }));
      }
    }
    function configureColors() {
      colors.replaceChildren();
      if(matrixTypes.has(root)) {matrixColors(); return;}
      if (!defaults) return;
      const targets = headers.filter(k=>isColorColumn(k.toLowerCase()));
      const groups = headers.filter(k=>!targets.includes(k));
      if (!targets.length || !groups.length) return;
      if (!groups.includes(groupKey)) groupKey=groups.find(k=>k.toLowerCase()===defaults[0]) || groups[0];
      if (!targets.includes(paintKey)) paintKey=targets.find(k=>k.toLowerCase()===defaults[1]) || targets[0];
      function selectKey(choices, selected, callback) {
        const select=element("select");
        choices.forEach(key=>select.add(new window.Option(key,key)));
        select.value=selected; select.onchange=()=>callback(select.value);
        return select;
      }
      const sync=element("input"); sync.type="checkbox"; sync.checked=syncGroup;
      sync.onchange=()=>{syncGroup=sync.checked;};
      colors.append(field("按列分组",selectKey(groups,groupKey,v=>{groupKey=v;})),
        field("颜色列",selectKey(targets,paintKey,v=>{paintKey=v;})),
        button("按类别补色",()=>{const count=applyColors();draw();notice.textContent="已为 "+count+" 行补色";}),
        button("按类别重配",()=>{const count=applyColors(true);draw();notice.textContent="已按类别重新配色 "+count+" 行";}),
        field("手动改色同步同类",sync));
    }
    function applyColors(replace=false) {
      const g=headers.indexOf(groupKey), c=headers.indexOf(paintKey);
      if (g<0 || c<0) return 0;
      const known=new Map(), used=new Set();
      for (const row of rows) {
        const tag=row[g]?.trim(), color=row[c]?.trim();
        if (!replace && tag && color) {
          if (!known.has(tag)) known.set(tag,color);
          used.add(color.toLowerCase());
        }
      }
      let index=0, count=0;
      for (const row of rows) {
        const tag=row[g]?.trim();
        if (!tag || (!replace && row[c]?.trim())) continue;
        if (!known.has(tag)) {
          let color;
          do {color=colorAt(index++);} while (used.has(color));
          known.set(tag,color); used.add(color);
        }
        row[c]=known.get(tag); count++;
      }
      return count;
    }
    function autoColors() {
      if (root==="colored_strip" || root==="colored_range") return applyColors();
      return 0;
    }
    function fillDown(i,j) {
      const source=rows[i][j] ?? "";
      let count=0;
      for(let n=i+1;n<rows.length;n++) {
        if (!hasData(rows[n])) continue;
        rows[n][j]=source;count++;
      }
      draw();
      notice.textContent="已向下原样填充 "+count+" 行";
    }
    function commitColor(i,j,value) {
      rows[i][j]=value;
      const g=headers.indexOf(groupKey);
      const group=rows[i][g]?.trim();
      if(syncGroup && headers[j]===paintKey && group) {
        for(const row of rows) if(row[g]?.trim()===group) row[j]=value;
        for(const input of grid.querySelectorAll(`.sheet-value[data-column="${j}"]`)) {
          const row=rows[Number(input.dataset.row)];
          input.value=row[j] || "";
          const swatch=input.parentElement.querySelector(".sheet-swatch");
          if(swatch) swatch.value=pickerHex(input.value);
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
        const hasHeader = column === 0 && row <= 0 && first.some(v => v.trim().toLowerCase() === "id");
        if (row === -1 || hasHeader) {
          if (root === "MSA" && first.map(v=>v.toLowerCase()).join("\t") !== "id\tsequence") throw Error("比对表头须为 id 和 sequence。");
          if (column === 0 && hasHeader) {
            if (current || rows.some(r=>r.some(Boolean))) {
              if (first.length > headers.length || first.some((v,i)=>v.toLowerCase()!==headers[i].toLowerCase())) throw Error("粘贴表头与现有列不一致。请先调整列，或粘贴不含表头的数据。");
            } else {
              headers = first.map(v=>v.trim());
              // Keep the color destination available for a two-column ID/category clipboard.
              if (defaults && headers.some(k=>k.toLowerCase()===defaults[0]) && !headers.some(k=>k.toLowerCase()===defaults[1])) headers.push(defaults[1]);
            }
          } else first.forEach((v,i)=>{headers[column+i]=v.trim();});
          block = block.slice(1);
          row = 0;
        }
        const width = block.reduce((max,r)=>Math.max(max,column+r.length),headers.length);
        if (width > headers.length && !matrixTypes.has(root)) throw Error("粘贴列数超过当前表头，请核对列顺序。");
        while (headers.length < width) headers.push("Field_" + headers.length);
        block.forEach((values,i)=>{
          const target = rows[row+i] ??= [];
          values.forEach((value,j)=>{target[column+j]=value;});
        });
        configureColors();
        const colored=autoColors();
        notice.textContent="已粘贴 "+block.length+" 行" + (colored ? "，已为 "+colored+" 行配色" : "");
        error.textContent = ""; draw();
      } catch(problem) {error.textContent = problem.message;}
    }
    function draw() {
      const table = element("table"), head = table.createTHead().insertRow();
      head.append(element("th", "#"));
      headers.forEach((key,j)=>{
        const th=element("th"), input=element("input");
        input.value=key; input.readOnly=!matrixTypes.has(root) || key.toLowerCase()==="id";
        input.setAttribute("aria-label","列名 " + (j+1));
        input.onchange=()=>{headers[j]=input.value.trim();configureColors();};
        input.onpaste=e=>paste(e,-1,j);
        th.append(input);
        head.append(th);
      });
      head.append(element("th", ""));
      const tbody=table.createTBody();
      start=Math.min(Math.max(0,start),Math.max(0,rows.length-windowSize));
      function spacer(count) {
        if (!count) return;
        const tr=tbody.insertRow(); tr.className="sheet-space"; tr.setAttribute("aria-hidden","true");
        const cell=tr.insertCell();cell.colSpan=headers.length+2;cell.style.height=count*rowHeight+"px";
      }
      spacer(start);
      rows.slice(start,start+windowSize).forEach((values,offset)=>{
        const i=start+offset,tr=tbody.insertRow();
        tr.insertCell().textContent=String(i+1);
        headers.forEach((key,j)=>{
          const value=values[j] ?? "";
          const col=key.toLowerCase();
          let options=matrixTypes.has(root) ? null : cellOptions[col];
          if (!matrixTypes.has(root) && col==="scope") options=root==="colored_range"?["Label","Clade","Full"]:["node","clade"];
          if (root==="binary" && col!=="id") options=["1","0","-1"];
          const td=tr.insertCell();
          const set=v=>{values[j]=v;};
          const control=options ? dropdown(options,value,set) : element("input");
          if (!options) {control.value=value;control.oninput=()=>set(control.value);}
          control.className="sheet-value";
          control.dataset.row=String(i); control.dataset.column=String(j);
          td.append(control);
          if (defaults && isColorColumn(col)) {
            const swatch=element("input"); swatch.type="color"; swatch.className="sheet-swatch";
            swatch.setAttribute("aria-label","选择颜色 "+key+" "+(i+1));
            swatch.value=pickerHex(value); control.classList.add("with-swatch");
            control.oninput=()=>{set(control.value); swatch.value=pickerHex(control.value);};
            control.onchange=()=>commitColor(i,j,control.value);
            swatch.oninput=()=>{control.value=swatch.value;commitColor(i,j,swatch.value);};
            swatch.onchange=swatch.oninput;
            td.append(swatch);
          }
          control.setAttribute("aria-label",key+" "+(i+1)); control.onpaste=e=>paste(e,i,j);
          control.onkeydown = e => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const target = Math.max(0, i + (e.shiftKey ? -1 : 1));
            if (!rows[target]) rows.push([]);
            goToRow(target,j);
          };
          const handle=button("",()=>{});
          handle.className="sheet-handle"; handle.tabIndex=-1;
          handle.title="双击将此值原样复制到下方所有数据行";
          handle.setAttribute("aria-label","向下填充 "+key+" "+(i+1));
          handle.onmousedown=e=>e.preventDefault();
          handle.ondblclick=e=>{e.preventDefault();fillDown(i,j);};
          td.append(handle);
        });
        tr.insertCell().append(button("×",()=>{rows.splice(i,1); if (!rows.length) rows.push([]);draw();}));
      });
      spacer(Math.max(0,rows.length-start-windowSize));
      grid.replaceChildren(table);
      tally.textContent="共 "+rows.length+" 行";
      jump.max=String(rows.length);
    }
    async function save(){
      try {
        const title=name.value.trim();
        if (!title) throw Error("请填写 dataset 名称。");
        const keys=headers.map(v=>v.trim());
        if (keys.some(k=>!k) || new Set(keys.map(k=>k.toLowerCase())).size!==keys.length) throw Error("列名不能为空或重复。");
        const id=keys.findIndex(k=>k.toLowerCase()==="id");
        if (id<0) throw Error("请保留 id 列，用于匹配树上的节点。");
        autoColors();
        const data=rows.filter(row=>row.some(cell=>cell?.trim()));
        if (!data.length) throw Error("请至少填写一行数据。");
        const missing=rows.findIndex(row=>row.some(cell=>cell?.trim()) && !row[id]?.trim());
        if (missing>=0) throw Error("第 "+(missing+1)+" 行缺少 id。");
        if (data.some(row=>row.length>keys.length && row.slice(keys.length).some(Boolean))) throw Error("部分行的列数超过表头，请补全列名。");
        const lines=root==="MSA" ? data.map(row=>">"+row[id]+"\n"+(row[1]||"")) : [keys.join("\t"),...data.map(row=>keys.map((_,j)=>row[j]??"").join("\t"))];
        const content=[...comments,...lines].join("\n");
        const settings={...metadata,name:title};
        if ((root==="bar" || root==="binary") && !current) settings.color_palette=seriesColors();
        if(root!=="MSA") settings.sep="\t";
        delete settings.data;
        let source=["[[dataset."+root+"]]",...Object.entries(settings).map(([key,val])=>(/^[a-zA-Z0-9_-]+$/.test(key)?key:JSON.stringify(key))+" = "+api.value(val)), "data = "+api.block(content)].join("\n")+"\n";
        if (original) {
          // Keep comments and original formatting outside the data when editing ordinary TOML blocks.
          try {
            const marker = "sheet-" + crypto.randomUUID();
            let preserved = api.replaceBody(original, marker);
            for (const key of ["name", "sep", styleOptions[root]?.[0], "color_palette", "color_min", "color_mid", "color_max"].filter(Boolean)) {
              if (config[key] === settings[key]) continue;
              const assignment = new RegExp("^([ \\t]*)" + key + "[ \\t]*=.*$", "m");
              const value = settings[key];
              const line = value === undefined ? "" : key + " = " + api.value(value);
              if (assignment.test(preserved)) preserved = preserved.replace(assignment, () => line);
              else if (line) preserved = preserved.replace(/^(\s*\[\[dataset\.[^\n]+)$/m, match => match + "\n" + line);
            }
            const candidate = api.replaceBody(preserved, content);
            const check = api.table(candidate, root);
            if (Object.keys({...metadata, ...settings, ...config}).every(k => k === "data" || JSON.stringify(check[k]) === JSON.stringify(settings[k]))) source = candidate;
          } catch { /* Single-line data assignments use the parsed settings above. */ }
        }
        if(!ctx.tree) throw Error("请先打开进化树，再保存 dataset。");
        saveButton.disabled=true;
        if(current){
          const {dataset}=api.apply(current,source,ctx.tree);
          const match=api.matches(dataset,ctx.tree);
          Object.assign(dataset,{matched:match.matched, skipped:match.unmatched, unmatchedRows:match.unmatchedRows});
          ctx.updateEditor(present=>({...present,datasets:present.datasets.map(item=>item.id===current.id?dataset:item)}));
          ctx.setStatus(title+" · "+match.matched+"/"+match.total+" 行匹配");
        }else{
          await ctx.importPayloads([{name:title+".toml",ext:"toml",content:source}],"dataset");
        }
        close();
      }catch(problem){error.textContent=problem.message; saveButton.disabled=false;}
    }
    const actions=element("div",undefined,"sheet-tools"), saveButton=button("保存到树",save);
    saveButton.className="primary";
    actions.append(saveButton, button("取消",close));
    error.textContent="";
    body.replaceChildren(element("h2",(current?"编辑":"新建")+" · "+label),top,colors,
      element("p","id 填树上的标签。粘贴时自动扩行，可带 id 表头。双击单元格右下角方块，原样填至最后一条数据。","sheet-note"),
      element("p","示例顺序（每项一格）　"+sampleRows[root],"sheet-note"),grid,tools,error,actions);
    configureColors();draw();
  }
  try {
    if (current) edit(api.roots[current.type]); else choose();
  } catch(problem) {
    body.replaceChildren(element("p",problem.message),button("打开原始编辑器",()=>{close();ctx.openDatasetEditor(current);}),button("关闭",close));
  }
}
