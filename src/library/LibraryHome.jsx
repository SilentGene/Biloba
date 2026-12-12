import {useState} from "react";
import {Folder, FolderOpen, FolderPlus, Library, Search, Download, FileInput, Pencil, ChevronsRight, RefreshCw} from "lucide-react";
import { importFormats } from "../io/formats.js";
import "./library.css";

const dt=new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
const date=value=>Number.isFinite(Date.parse(value))?dt.format(new Date(value)):"—";
export function LibraryHome({library:l,readDroppedFiles}) {
  const [query,setQuery]=useState(""),[format,setFormat]=useState("auto"),[folderName,setFolderName]=useState(null);
  const [target,setTarget]=useState(""),[editing,setEditing]=useState(null),[name,setName]=useState(""),[description,setDescription]=useState("");
  const rows=l.files.filter(f=>!l.dir||f.rel.startsWith(l.dir+"/")).flatMap(f=>
    (f.info?.trees || [{name:f.rel.split("/").pop(),description:f.problem}]).map((tree,index)=>({f,tree,index})))
    .filter(({tree,f})=>[tree.name,tree.description,f.rel,...(f.info?.types || [])].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>(Date.parse(b.f.info?.modified)||0)-(Date.parse(a.f.info?.modified)||0)||a.tree.name.localeCompare(b.tree.name));
  const changeDir=dir=>{l.setDir(dir);setFolderName(null);setEditing(null);};
  const onImport=kind=>l.task(async()=>{
    const files=await window.biloba.openFiles(kind);
    if(kind!=="project" && files.some(f=>/\.bba$/i.test(f.name)))throw Error("请使用“导入 BBA 项目”入口");
    await l.importFiles(files,kind,false);
  });
  return <main className="tree-library" data-library-home aria-busy={l.busy}
    onDragOver={e=>{if(e.dataTransfer?.types.includes("Files"))e.preventDefault();}}
    onDrop={e=>{e.preventDefault();const dropped=Array.from(e.dataTransfer?.files||[]);if(dropped.length)l.task(async()=>l.importFiles(await readDroppedFiles(dropped),"auto",false));}}>
    <header className="lib-top" data-tauri-drag-region><img src="./logo-360px.png" alt=""/><strong>Biloba Tables</strong><span>本地进化树库</span></header>
    {!l.root ? <section className="lib-welcome"><Library size={36}/><h1>设置进化树库</h1><p>选择存储位置后，软件会在其中创建 Biloba 文件夹。进化树和三级分类目录都保存在这里。</p>
      <button className="lib-primary" disabled={l.busy} onClick={()=>l.task(l.choose)}><FolderOpen size={17}/>选择默认存储目录</button>{l.error&&<p role="alert">{l.error}</p>}</section> :
    <div className="lib-layout"><aside><div className="lib-aside-title"><h2>目录</h2><button title="新建子目录" aria-label="新建子目录" disabled={l.busy||l.dir.split("/").filter(Boolean).length>=3} onClick={()=>setFolderName("")}><FolderPlus size={17}/></button></div>
      <nav aria-label="进化树目录">{["",...l.folders].map(path=><button key={path} className={path===l.dir?"chosen":""} style={{paddingLeft:10+12*path.split("/").filter(Boolean).length}} onClick={()=>changeDir(path)}>
        {path===l.dir?<FolderOpen size={16}/>:<Folder size={16}/>} {path.split("/").pop()||"全部进化树"}</button>)}</nav>
      {folderName!==null && <form className="lib-form" onSubmit={e=>{e.preventDefault();l.task(async()=>{await l.createFolder(folderName.trim());changeDir([l.dir,folderName.trim()].filter(Boolean).join("/"));});}}>
        <label>新目录名<input autoFocus required value={folderName} onChange={e=>setFolderName(e.target.value)}/></label><div><button className="lib-primary" disabled={l.busy}>创建</button> <button type="button" onClick={()=>setFolderName(null)}>取消</button></div></form>}
      <footer><small>当前树库</small><span title={l.root}>{l.root}</span><button onClick={()=>l.task(async()=>{await l.choose();setEditing(null);setFolderName(null);})}>更换目录</button></footer></aside>
      <section className="lib-content"><div className="lib-heading"><div><h1>{l.dir.split("/").pop()||"全部进化树"}</h1><small>{l.dir||"本地树库"} · {rows.length} 棵树</small></div>
        <button aria-label="刷新树库" onClick={()=>l.task(l.refresh)}><RefreshCw size={16}/></button></div>
        <div className="lib-actions"><select aria-label="原始树格式" value={format} onChange={e=>setFormat(e.target.value)}><option value="auto">自动识别树格式</option>{importFormats.filter(x=>x.id!=="project").map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select>
        <button className="lib-primary" disabled={l.busy} onClick={()=>onImport(format)}><FileInput size={16}/>导入原始树</button>
        <button disabled={l.busy} onClick={()=>onImport("project")}><FolderOpen size={16}/>导入 BBA 项目</button>
        <label className="lib-search"><Search size={15}/><input aria-label="搜索树库" placeholder="搜索树名、描述或 dataset" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
        {l.error&&<p className="lib-error" role="alert">{l.error}</p>}
        {editing && <form className="lib-form lib-edit" onSubmit={e=>{e.preventDefault();l.task(async()=>{await l.editInfo(editing.f,editing.index,name,description);setEditing(null);});}}>
          <label>进化树名称<input required autoFocus value={name} onChange={e=>setName(e.target.value)}/></label>
          <label>描述<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label>
          <label>项目所在目录<select aria-label="项目所在目录" value={target} onChange={e=>setTarget(e.target.value)}>
            {["",...l.folders].map(p=><option key={p} value={p}>{p||"树库根目录"}</option>)}</select></label>
          <div><button type="button" disabled={l.busy||target===editing.f.rel.split("/").slice(0,-1).join("/")} onClick={()=>l.task(async()=>{await l.moveEntry(editing.f,target);changeDir(target);})}>移动项目</button> <button className="lib-primary" disabled={l.busy}>保存详情</button> <button type="button" onClick={()=>setEditing(null)}>取消</button></div></form>}
        {rows.length ? <div className="lib-table"><table><thead><tr>{["进化树 / 描述","创建时间","最后修改","分支数","Datasets / 类别","操作"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
          {rows.map(({f,tree,index})=><tr key={f.rel+"#"+index}><td><button className="lib-tree-name" disabled={l.busy || !f.info} onClick={()=>l.task(()=>l.openEntry(f,index))}>{tree.name}<ChevronsRight size={14}/></button>
            {tree.description&&<p>{tree.description}</p>}<small>{f.rel}</small></td><td>{date(f.info?.created)}</td><td>{date(f.info?.modified)}</td><td>{tree.branches??"—"}</td>
            <td>{f.info?.count??"—"}<small>{f.info?.types?.join(" · ")}</small></td><td><div className="lib-row-actions"><button aria-label={"编辑 "+tree.name} title="编辑名称和描述" disabled={!f.info||l.busy} onClick={()=>{setTarget(f.rel.split("/").slice(0,-1).join("/"));setEditing({f,tree,index});setName(tree.name);setDescription(tree.description);}}><Pencil size={15}/></button>
            <button aria-label={"导出 "+tree.name} title="导出完整 BBA 项目" disabled={l.busy||!f.info} onClick={()=>l.task(()=>l.exportEntry(f))}><Download size={15}/></button></div></td></tr>)}</tbody></table></div> :
          <p className="lib-empty">{query?"没有符合条件的进化树":"这个目录里还没有进化树。可导入原始树文件或 .bba 项目。"}</p>}
      </section></div>}
  </main>;
}
