import {
  isManualLeafLabelDataset,
  leafLabelRowFromDraft,
  leafLabelTextRow,
  manualLeafLabelRowForTip,
  withManualLeafLabelEdits,
  withManualStyleRow
} from "../datasets/manual.js";
import { coerceNumber } from "../utils/numbers.js";
import { colorToHex } from "../utils/color.js";
import { annotationsFromNewick, cladeKeyForNode } from "../cladeAnnotations.js";

// The look of a clade name that a node row leaves to the default (no label_* column).
const defaultCladeText = { fontSize: 14, color: "#333333", offsetX: 12, offsetY: 0 };

// The node style dialogs whose draft is one editor update (all but "Create colored range / strip",
// which add a new row and are previewed on their own).
export const editorUpdateDialogTypes = ["branch", "node", "label", "text-only", "clade-text"];

/** The clade names with `node`'s name set to `text` (removed when blank). */
export function cladeNamesWithDraft(names, node, text) {
  const next = (names || [])
    .filter((item) => item.nodeId !== node.id)
    .map(({ nodeId, cladeKey, text: name }) => ({ nodeId, cladeKey, text: name }));
  if (typeof text === "string" && text.trim()) next.push({ nodeId: node.id, cladeKey: cladeKeyForNode(node), text });
  return next;
}

// The datasets with a clade name dialog's look: label_* columns in the node's "Manual node symbols"
// row, triangle_* columns in its "Manual branch styles" row.
function datasetsWithCladeTextDraft(datasets, target, draft, ids) {
  const differs = (key, value) => (value !== defaultCladeText[key] ? value : undefined);
  const fontStyle = draft.bold ? (draft.italic ? "Bold-Italic" : "Bold") : draft.italic ? "Italic" : undefined;
  const withNodeRow = withManualStyleRow(datasets, "node", target, "node", {
    labelFontSize: differs("fontSize", coerceNumber(draft.fontSize, 14)),
    labelColor: differs("color", colorToHex(draft.color, "#333333")),
    labelFontStyle: fontStyle,
    labelOffsetX: differs("offsetX", coerceNumber(draft.offsetX, 12)),
    labelOffsetY: differs("offsetY", coerceNumber(draft.offsetY, 0))
  }, ids.node);
  return withManualStyleRow(withNodeRow, "branch", target, "node", {
    triangleFill: draft.triangleFillColor || undefined,
    triangleBorderColor: draft.triangleBorderColor || undefined,
    triangleBorderWidth: draft.triangleBorderWidth ?? undefined
  }, ids.branch);
}

/**
 * What applying a node style dialog's draft does to the editor state, as `(present) => present`,
 * or null for a dialog type that is not one editor update. The same update is shown on the tree
 * while the dialog is open and recorded (one undo step) when it is applied.
 * @param {any} dialog The dialog ({ type, node, scope, kind }).
 * @param {any} draft
 * @param {{ target: string, settings: any, ids?: { node?: string, branch?: string, leafLabel?: string } }} context
 *   target: the dataset row id naming the dialog's node (by its tips).
 */
export function styleDraftUpdate(dialog, draft, { target, settings, ids = {} }) {
  const node = dialog?.node;
  if (!node || !editorUpdateDialogTypes.includes(dialog.type)) return null;
  const scope = dialog.scope === "clade" ? "clade" : "node";
  if (dialog.type === "branch") {
    return (present) => ({
      ...present,
      datasets: withManualStyleRow(present.datasets, "branch", target, scope, {
        color: colorToHex(draft.color, settings.branchColor),
        lineStyle: ["solid", "dashed", "dotted"].includes(draft.lineStyle) ? draft.lineStyle : "solid",
        width: coerceNumber(draft.widthFactor, 1)
      }, ids.branch)
    });
  }
  if (dialog.type === "node") {
    return (present) => ({
      ...present,
      datasets: withManualStyleRow(present.datasets, "node", target, scope, {
        shape: draft.shape || "circle",
        fillColor: colorToHex(draft.fillColor, "#000000"),
        borderColor: colorToHex(draft.borderColor, "#000000"),
        borderWidth: coerceNumber(draft.borderWidth, 0),
        size: coerceNumber(draft.size, 2)
      }, ids.node)
    });
  }
  // Every "Leaf Label" / "Leaf labels" / "Edit leaf text" edit goes into the "Manual leaf labels"
  // leaf_label dataset (created on first use): one row per tip, or per clade for "Leaf labels".
  if (dialog.type === "label" || dialog.type === "text-only") {
    return (present) => {
      const manualDataset = present.datasets.find(isManualLeafLabelDataset);
      let row;
      if (dialog.type === "text-only") {
        row = leafLabelTextRow(node, manualLeafLabelRowForTip(manualDataset, node), typeof draft.text === "string" ? draft.text : "");
      } else {
        row = leafLabelRowFromDraft(node, draft, settings, scope === "clade" ? target : undefined);
      }
      return withManualLeafLabelEdits(present, [{ node, row }], { datasetId: manualDataset?.id || ids.leafLabel });
    };
  }
  // The clade name dialog. The name is the node's name in the tree (saved in its Newick text).
  return (present) => ({
    ...present,
    datasets: datasetsWithCladeTextDraft(present.datasets, target, draft, ids),
    treeTabs: present.treeTabs.map((tab) => (tab.id === present.activeTreeId
      ? { ...tab, cladeAnnotations: cladeNamesWithDraft(tab.cladeAnnotations ?? annotationsFromNewick(tab.newick), node, draft.text) }
      : tab))
  });
}
