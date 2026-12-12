import { useEffect, useRef, useState } from "react";
import { projectFromEditor } from "../state/projectEditor.js";
import { archiveText, asProject, importKind, libraryInfo, projectInfo, stem } from "./project.js";
import { readProjectToml } from "../io/projectFile.js";

export function useTreeLibrary({loadRaw, activeTree, currentFileTrees, editorState, dispatchEditor, canvasViewportStore, setStatus, showCanvasError}) {
  const api=window.biloba?.library;
  const [home,setHome]=useState(Boolean(api)), [root,setRoot]=useState(""), [dir,setDir]=useState("");
  const [files,setFiles]=useState([]),[folders,setFolders]=useState([]),[error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const running=useRef(false), records=useRef(new Map()), pending=useRef(null);
  const full=rel=>root.replace(/\/$/,"")+"/"+rel;
  async function refresh() {
    const listing=await api.list();
    const catalog=[];
    for (const e of listing.files) {
      try {
        let info=libraryInfo(e.header);
        if(!info) {
          const doc=await api.read(e.rel);
          const when=new Date(e.created || e.modified || Date.now()).toISOString();
          info=projectInfo(readProjectToml(doc.content),null,when);
          info.modified=new Date(e.modified || Date.now()).toISOString();
        }
        catalog.push({...e,info});
      } catch(problem){catalog.push({...e,problem:String(problem)});}
    }
    setFiles(catalog);setFolders(listing.folders);
  }
  useEffect(()=>{
    if(!api) return;
    (async()=>{const saved=await api.getRoot();if(saved){setRoot(saved);await refresh();}})().catch(e=>setError(String(e)));
    // The native service instance stays the same throughout a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[api]);
  async function task(fn) {
    if(running.current)return;
    running.current=true;setBusy(true);setError("");
    try {return await fn();} catch(e){setError(String(e));} finally {running.current=false;setBusy(false);}
  }
  async function choose() {
    const value=await api.choose();
    if(!value)return;
    setRoot(value);setDir("");setFiles([]);setFolders([]);await refresh();
  }
  async function readEntry(entry) {
    const doc=await api.read(entry.rel);
    const project=readProjectToml(doc.content);
    const meta=libraryInfo(doc.content) || entry.info || projectInfo(project);
    return {doc,project,meta};
  }
  async function openEntry(entry,index=0) {
    const {doc,meta}=await readEntry(entry);
    const path=full(entry.rel);
    await loadRaw([{name:entry.rel.split("/").pop(),path,ext:".bba",content:doc.content,libraryTree:index}],"project");
    records.current.set(path,{info:meta,rel:entry.rel,revision:doc.revision});
    setHome(false);setError("");
  }
  async function importFiles(payloads,hint="auto",openInEditor=true) {
    if(!api)return loadRaw(payloads,hint);
    if(!root)throw Error("请先在启动页选择默认存储目录");
    let added=false;
    try {
      for(const file of payloads) {
        const kind=importKind(file,hint);
        if(kind==="dataset") {
          if(home)throw Error("请先打开一棵树，再导入 dataset");
          await loadRaw([file],"dataset");continue;
        }
        const relative=file.path?.startsWith(root.replace(/\/$/,"")+"/") ? file.path.slice(root.replace(/\/$/,"").length+1) : "";
        if(kind==="bba" && relative && files.some(f=>f.rel===relative)){
          if(openInEditor)await openEntry(files.find(f=>f.rel===relative));continue;
        }
        const project=asProject(file,kind);
        const previous=kind==="bba" ? libraryInfo(file.content) : null;
        const info=projectInfo(project,previous,previous?.modified || new Date().toISOString());
        const entry=await api.write({dir,stem:stem(file.name.replace(/\.[^.]+$/,"")),rel:null,expected:null,content:archiveText(project,info)});
        added=true;if(openInEditor)await openEntry({...entry,info});
      }
    }finally{if(added)await refresh();}
  }
  function snapshot() {
    const project=projectFromEditor(editorState.present,currentFileTrees.length?currentFileTrees:[activeTree]);
    const view=canvasViewportStore?.get();
    if(view)project.settings={...project.settings,treeX:view.x,treeY:view.y,treeZoom:view.scale};
    return project;
  }
  async function doSave(copy) {
    if(!activeTree) return false;
    const old=records.current.get(activeTree.filePath), project=snapshot(), info=projectInfo(project,old?.info);
    const content=archiveText(project,info);
    if(copy) {
      const saved=await api.export(content,stem(activeTree.name)+".bba");
      if(saved)setStatus("已导出 BBA 项目");return saved;
    }
    if(old && activeTree.filePath!==full(old.rel)) throw Error("当前项目属于另一存储目录，请先导出副本");
    const entry=await api.write({dir,stem:stem(activeTree.name),rel:old?.rel || null,expected:old?.revision || null,content});
    const path=full(entry.rel); records.current.set(path,{info,rel:entry.rel,revision:entry.revision});
    for (const tab of currentFileTrees.length ? currentFileTrees : [activeTree]) dispatchEditor({type:"sync-tree-file",treeId:tab.id,
      file:{fileName:entry.rel.split("/").pop(),filePath:path,fileFormat:"bba"},markSaved:true});
    setStatus("已保存 "+entry.rel);return true;
  }
  async function save(copy=false) {
    if(pending.current) return pending.current;
    const operation=doSave(copy).catch(e=>{setError(String(e));showCanvasError(String(e));return false;});
    pending.current=operation;
    try{return await operation;}finally{pending.current=null;}
  }
  async function showHome() {
    if(currentFileTrees.some(t=>t.isDirty) && !await save()) return;
    setHome(true);setError("");await task(refresh);
  }
  async function editInfo(entry,index,name,description) {
    const {doc,project,meta}=await readEntry(entry);
    if(doc.revision!==entry.revision) throw Error("项目已更改，请刷新后重试");
    name=name.trim();if(!name)throw Error("树名不能为空");
    if(project.trees.some((t,i)=>i!==index && t.name===name))throw Error("项目中已有同名进化树");
    project.trees[index].name=name;
    const info=projectInfo(project,meta);info.trees[index].description=description;
    await api.write({dir:"",stem:"",rel:entry.rel,expected:doc.revision,content:archiveText(project,info)});await refresh();
  }
  async function moveEntry(entry,target) {
    const moved=await api.move(entry.rel,target,entry.revision);
    const oldPath=full(entry.rel),path=full(moved.rel);
    records.current.delete(oldPath);records.current.set(path,{rel:moved.rel,revision:moved.revision,info:entry.info});
    for(const tab of editorState.present.treeTabs.filter(t=>t.filePath===oldPath))
      dispatchEditor({type:"sync-tree-file",treeId:tab.id,file:{filePath:path,fileName:path.split("/").pop(),fileFormat:"bba"},markSaved:true});
    await refresh();
  }
  async function exportEntry(entry){
    const {doc}=await readEntry(entry);await api.export(doc.content,entry.rel.split("/").pop());
  }
  return {enabled:Boolean(api),home,root,dir,setDir,files,folders,error,busy,task,choose,refresh,openEntry,
    importFiles,save,showHome,editInfo,moveEntry,exportEntry,createFolder:async name=>{await api.mkdir(dir,name);await refresh();}};
}
