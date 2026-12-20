import { createLucideIcon } from "lucide-react";

// A file with a small tree in its corner, drawn in Lucide's style (24 px grid, 2 px stroke):
// the start page's "Import phylogenetic tree".
export const FileTree = createLucideIcon("file-tree", [
  ["path", { d: "M11.1 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.589 3.588A2.4 2.4 0 0 1 20 8v3.25", key: "1" }],
  ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5", key: "2" }],
  ["path", { d: "M11 17h4m0-3v6m0-6h7m-7 6h3m0-2v4m0-4h4m-4 4h4", key: "3" }]
]);
