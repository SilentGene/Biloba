import { parse } from "smol-toml";
import { projectToToml, readProjectToml } from "../io/projectFile.js";
import { newickSummary, convertTreeFileToTabs } from "../io/newick.js";
import { inferImportFormat, hasBilobaNexusBlock } from "../io/formats.js";
import { createDefaultSettings } from "../model/settings.js";
import { projectFromEditor } from "../state/projectEditor.js";

const prefix = "biloba_library = ";
export function libraryInfo(text) {
  const first = text?.split("\n", 1)[0];
  if (!first?.startsWith(prefix)) return null;
  const info = parse(first).biloba_library;
  if (info.version !== 1 || !Array.isArray(info.trees) || !Array.isArray(info.types)) throw Error("无法识别 BBA 项目信息");
  return info;
}
export function stem(name) {
  // eslint-disable-next-line no-control-regex
  return [...name.replace(/[\\/:\u0000-\u001f]/g, "_").replace(/^\.+/, "").trim()].slice(0,48).join("") || "进化树";
}
export function projectInfo(project, previous, date = new Date().toISOString()) {
  const datasets = project.datasets || [];
  const trees = project.trees.map((tree,i)=>{
    const {nodes} = newickSummary(tree.newick);
    if (!nodes) throw Error("进化树格式无效：" + tree.name);
    return {name:tree.name, description:previous?.trees?.[i]?.description || "", branches:nodes-1};
  });
  return {version:1, created:previous?.created || date, modified:date, trees,
    count:datasets.length, types:[...new Set(datasets.map(d=>d.type))]};
}
function inline(value) {
  if(Array.isArray(value)) return "[" + value.map(inline).join(", ") + "]";
  if(value && typeof value==="object") return "{ " + Object.entries(value).map(([k,v])=>k+" = "+inline(v)).join(", ") + " }";
  return JSON.stringify(value);
}
export function archiveText(project, info) {
  return prefix + inline(info) + "\n" + projectToToml(project);
}
export function importKind(file, hint) {
  if (/\.bba$/i.test(file.name)) return "bba";
  // Test project signatures before looking for individual dataset sections.
  if (hint==="project" || /\.biloba$/i.test(file.name) || hasBilobaNexusBlock(file.content) ||
      /^\s*\[trees\]\s*(?:#.*)?$/im.test(file.content)) throw Error("完整项目仅支持 gzip 压缩的 .bba 文件");
  const format=inferImportFormat(file,hint);
  if (["toml","biloba-nexus"].includes(format)) throw Error("完整项目仅支持 .bba 格式");
  return format;
}
export function asProject(file,format) {
  if (format==="bba") return readProjectToml(file.content);
  const tabs=convertTreeFileToTabs(file,format);
  const project=projectFromEditor({activeTreeId:tabs[0]?.id,settings:createDefaultSettings(),datasets:[],legends:[],notes:""},tabs);
  if(project.trees.length===1) project.trees[0].name=file.name.replace(/\.[^.]+$/,"");
  return project;
}
