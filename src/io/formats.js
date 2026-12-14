import { contentWithoutByteOrderMark } from "../datasets/table.js";
import { isBilobaDataset, isColoredRangeDataset, isLeafLabelDataset, isNodeDataset } from "../datasets/parse.js";
import { msg } from "../i18nCore.js";

export const importFormats = [
  { id: "newick", label: "Newick", extensions: ".nwk, .newick, .tree" },
  { id: "nexus", label: "Nexus", extensions: ".nex, .nexus" },
  { id: "phyloxml", label: "phyloXML", extensions: ".xml, .phyloxml" },
  { id: "nexml", label: "NeXML", extensions: ".xml, .nexml" },
  { id: "phyjson", label: "phyJSON", extensions: ".json" },
  { id: "project", label: "Biloba Project", extensions: ".bba" }
];

export const exportFormats = [
  { id: "jpg", label: "JPG", hint: msg("Compressed bitmap image") },
  { id: "png", label: "PNG", hint: msg("Lossless bitmap image with transparency") },
  { id: "svg", label: "SVG", hint: msg("Editable vector graphic") },
  { id: "pdf", label: "PDF", hint: msg("Publication-ready vector document") }
];

export const saveFormats = [
  { id: "toml", label: "TOML", hint: msg("Biloba project file") },
  { id: "nwk", label: "NWK", hint: msg("Newick tree structure format") },
  { id: "biloba-nexus", label: "NEXUS", hint: msg("Project file with a private BILOBA block") }
];

// Added to the Open and Save As menus in the desktop app.
export const gitHubOpenItem = { id: "github", label: msg("GitHub…"), hint: msg("From your own GitHub repository") };
export const gitHubSaveItem = { id: "github", label: msg("GitHub…"), hint: msg("Project file in your own GitHub repository") };

export function hasBilobaNexusBlock(content) {
  return /\bbegin\s+biloba\s*;/i.test(contentWithoutByteOrderMark(content));
}

export function inferImportFormat(file, selectedFormat) {
  if (selectedFormat === "project") return "toml";
  if (isBilobaDataset(file.content)) return "dataset";
  if (selectedFormat && selectedFormat !== "auto" && selectedFormat !== "project") return selectedFormat;
  const lower = `${file.name}${file.ext}`.toLowerCase();
  const trimmed = file.content.trim();
  if (hasBilobaNexusBlock(file.content)) return "biloba-nexus";
  if (lower.endsWith(".toml") || lower.endsWith(".biloba")) return "toml";
  if (lower.endsWith(".nex") || lower.endsWith(".nexus") || lower.endsWith(".nxs") || trimmed.toLowerCase().startsWith("#nexus")) return "nexus";
  if (lower.endsWith(".phyloxml") || /<(?:[\w.-]+:)?(?:phyloxml|phylogeny)\b/i.test(trimmed)) return "phyloxml";
  if (lower.endsWith(".nexml") || /<(?:[\w.-]+:)?nexml\b/i.test(trimmed)) return "nexml";
  if (lower.endsWith(".json") || lower.endsWith(".phyjson") || trimmed.startsWith("{")) return "phyjson";
  if (isLeafLabelDataset(file.content) || isNodeDataset(file.content) || isColoredRangeDataset(file.content)) return "dataset";
  return "newick";
}
