import { contentWithoutByteOrderMark } from "../datasets/table.js";
import { isBilobaDataset, isColoredRangeDataset, isLeafLabelDataset, isNodeDataset } from "../datasets/parse.js";

export const importFormats = [
  { id: "newick", label: "Newick", extensions: ".nwk, .newick, .tree" },
  { id: "nexus", label: "Nexus", extensions: ".nex, .nexus" },
  { id: "phyloxml", label: "phyloXML", extensions: ".xml, .phyloxml" },
  { id: "nexml", label: "NeXML", extensions: ".xml, .nexml" },
  { id: "phyjson", label: "phyJSON", extensions: ".json" },
  { id: "project", label: "Biloba Project", extensions: ".toml" }
];

export const exportFormats = [
  { id: "jpg", label: "JPG", hint: "Compressed bitmap image" },
  { id: "png", label: "PNG", hint: "Lossless bitmap image with transparency" },
  { id: "svg", label: "SVG", hint: "Editable vector graphic" },
  { id: "pdf", label: "PDF", hint: "Publication-ready vector document" }
];

export const saveFormats = [
  { id: "toml", label: "TOML", hint: "Biloba project file" },
  { id: "nwk", label: "NWK", hint: "Newick tree structure format" },
  { id: "biloba-nexus", label: "NEXUS", hint: "Project file with a private BILOBA block" }
];

// Added to the Open and Save As menus in the desktop app.
export const gitHubOpenItem = { id: "github", label: "GitHub…", hint: "From your own GitHub repository" };
export const gitHubSaveItem = { id: "github", label: "GitHub…", hint: "Project file in your own GitHub repository" };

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
  if (lower.endsWith(".nex") || lower.endsWith(".nexus") || trimmed.toLowerCase().startsWith("#nexus")) return "nexus";
  if (lower.endsWith(".phyloxml") || trimmed.includes("<phyloxml") || trimmed.includes("<phylogeny")) return "phyloxml";
  if (lower.endsWith(".nexml") || trimmed.includes("<nex:nexml") || trimmed.includes("<nexml")) return "nexml";
  if (lower.endsWith(".json") || trimmed.startsWith("{")) return "phyjson";
  if (isLeafLabelDataset(file.content) || isNodeDataset(file.content) || isColoredRangeDataset(file.content)) return "dataset";
  return "newick";
}
