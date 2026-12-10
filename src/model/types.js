// Shared data shapes, described with JSDoc so `npm run typecheck` can check the code that uses them.
// This file has no runtime code.

/**
 * A node of a parsed tree, as Biloba draws it. Ids look like "n-12" (the node's number in the tree).
 * @typedef {object} TreeNode
 * @property {string} id
 * @property {string} name Tip label or internal node label ("" when there is none).
 * @property {number} length Branch length to the parent (0 when missing).
 * @property {Record<string, unknown>} annotation
 * @property {string} [support] An internal node's support value: a numeric label or its
 *   [&support=…] attribute (io/newickText.js).
 * @property {TreeNode[]} children
 */

/**
 * A tree prepared for display: collapsed clades have no children but keep a full copy.
 * @typedef {TreeNode & {
 *   collapsed: boolean,
 *   collapsedSnapshot: ViewNode | null,
 *   originalChildCount: number,
 *   children: ViewNode[]
 * }} ViewNode
 */

/**
 * Lookups built once per tree.
 * @typedef {object} TreeIndexes
 * @property {Map<string, TreeNode>} nodeById
 * @property {Map<string, TreeNode>} parentById
 * @property {Map<string, TreeNode>} tipLookup Tips by id and by name.
 */

/**
 * One tree in an open file. Several tabs share a fileId when a file holds several trees.
 * @typedef {object} TreeTab
 * @property {string} id
 * @property {string} [fileId]
 * @property {string} name
 * @property {string} [source]
 * @property {string} [fileName]
 * @property {string} [filePath]
 * @property {string} [fileFormat] "newick", "nexus", "phyloxml", "nexml", "phyjson", "toml" or "biloba-nexus".
 * @property {string} newick
 * @property {boolean} [rooted]
 * @property {boolean} [isDirty]
 * @property {unknown[]} [cladeAnnotations]
 */

/**
 * @typedef {"node" | "clade"} StyleScope
 */

/**
 * @typedef {object} LabelStyle
 * @property {string} id
 * @property {string} nodeId
 * @property {StyleScope} scope
 * @property {"tip" | "branch"} kind
 * @property {string} [color]
 * @property {string} [background]
 * @property {string} [text]
 * @property {boolean} [hasTextOverride]
 * @property {boolean} [bold]
 * @property {boolean} [italic]
 * @property {number} [sizeFactor]
 * @property {number} [size]
 * @property {string} [sourceDatasetId] Set when the style comes from a dataset.
 * @property {string} [sourceDatasetType]
 */

/**
 * @typedef {object} BranchStyle
 * @property {string} id
 * @property {string} nodeId
 * @property {StyleScope} scope
 * @property {string} color
 * @property {"solid" | "dashed" | "dotted"} lineStyle
 * @property {number} widthFactor
 */

/**
 * @typedef {object} NodeStyle
 * @property {string} id
 * @property {string} nodeId
 * @property {StyleScope} scope
 * @property {string} [shape]
 * @property {string} [fillColor]
 * @property {string} [borderColor]
 * @property {number} [borderWidth]
 * @property {number} [size]
 * @property {string} [sourceDatasetId]
 * @property {string} [sourceDatasetType]
 */

/**
 * @typedef {object} ColoredRange
 * @property {string} id
 * @property {string} label
 * @property {string} color
 * @property {number} fillOpacity
 * @property {number} borderOpacity
 * @property {number} borderWidth
 * @property {boolean} showBorder
 * @property {string} [borderColor] Outline color; the range's own color when missing.
 * @property {boolean} roundedCorner
 * @property {boolean} [gradient] Fill fades from 10% of fill_opacity on the root side to all of it on the tip side.
 * @property {boolean} showLabel
 * @property {boolean} edgeAlignedLabel
 * @property {number} labelFontSize
 * @property {"label" | "clade" | "full"} rangeScope
 * @property {string[]} nodeIds
 * @property {string} [sourceDatasetId]
 * @property {string} [sourceDatasetType]
 */

/**
 * Everything the editor holds at one moment; undo/redo store these. The editor fields (settings to
 * notes) belong to the active file and are shared by its trees; collapsedNodes and rotatedNodes
 * name nodes by tips (io/nodeRefs.js), so they fit every tree of the file. Styles are datasets.
 * @typedef {{
 *   treeTabs: TreeTab[],
 *   activeTreeId: string | null,
 *   settings: Record<string, any>,
 *   datasets: Record<string, any>[],
 *   selectedDataset: string | null,
 *   collapsedNodes: (string[] | string)[],
 *   rotatedNodes: (string[] | string)[],
 *   legends: Record<string, any>[],
 *   notes: string,
 *   fileEditorStates?: Record<string, Record<string, unknown>>
 * }} EditorSnapshot
 */

/**
 * @typedef {object} FileHistory
 * @property {EditorSnapshot[]} past
 * @property {EditorSnapshot[]} future
 */

/**
 * @typedef {object} EditorHistoryState
 * @property {EditorSnapshot} present
 * @property {Record<string, FileHistory>} histories Undo history per open file.
 */

export {};
