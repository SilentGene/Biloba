import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
export function desktopLibrary() {
  return {
    getRoot:()=>invoke("library_root"),
    choose:async()=>{const path=await open({directory:true,multiple:false,title:"选择默认进化树存储目录"});return path ? invoke("library_set_root",{path}) : null;},
    list:()=>invoke("library_list"),
    mkdir:(parent,name)=>invoke("library_mkdir",{parent,name}),
    move:(rel,dir,expected)=>invoke("library_move",{rel,dir,expected}),
    read:rel=>invoke("library_read",{rel}),
    write:args=>invoke("library_write",args),
    export:async(content,name)=>{
      let path=await save({defaultPath:name,filters:[{name:"Biloba 项目",extensions:["bba"]}]});
      if(!path) return false;
      if(!/\.bba$/i.test(path)) throw Error("导出文件名须以 .bba 结尾");
      await invoke("export_bba",{path,content});return true;
    }
  };
}
