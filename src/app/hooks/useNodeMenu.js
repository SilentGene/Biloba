import { defaultColoredRangeBorderOpacity, defaultColoredRangeBorderWidth, defaultColoredRangeFillOpacity, defaultColoredRangeLabelFontSize } from "../../datasets/config.js";
import { defaultColoredRangeLabel, leafLabelDraftForTip } from "../../datasets/manual.js";
import { pruneNewickAtNodeId, rerootNewickAtNodeId } from "../../io/newick.js";
import { openClade } from "../../state/openClade.js";
import { t } from "../../i18nCore.js";

// What each item of the node menu on the canvas does.
export function useNodeMenu({
  addNodeToColoredRange, cladeAnnotations, coloredStripDraftMemoryRef, effectiveLabelStyles = [], newick, present, replaceEditorUpdate, setCollapsedNodeIds,
  setRotatedNodeIds, setStatus, setStyleDialog, settings, treeSource, updateActiveTreeNewick
}) {
  async function handleNodeMenuAction(action, node) {
    if (!node) return;
    if (action?.type === "text-only") {
      setStyleDialog({ type: "text-only", node, scope: "node", kind: action.kind,
        draft: { text: action.text ?? node.name ?? "" } });
      return;
    }
    if (action === "clade-text") {
      setStyleDialog({ type: "clade-text", node,
        triangleBorderColor: settings.branchColor,
        triangleBorderWidth: Math.max(settings.branchWidth, 1),
        draft: cladeAnnotations.find((item) => item.nodeId === node.id)
        || { text: "", color: "#333333", fontSize: 14, bold: false, italic: false, offsetX: 12, offsetY: 0 } });
      return;
    }
    if (action === "open-clade") {
      const { name, update } = openClade(present, node.id);
      replaceEditorUpdate(update);
      setStatus(t("Opened clade {name} in a new tab", { name }));
      return;
    }
    if (action === "collapse") {
      setCollapsedNodeIds((value) => {
        const next = new Set(value);
        if (next.has(node.id)) next.delete(node.id);
        else next.add(node.id);
        return next;
      });
      setStatus(node.collapsed ? t("Expanded clade {name}", { name: node.name || node.id }) : t("Collapsed clade {name}", { name: node.name || node.id }));
      return;
    }
    if (action === "rotate") {
      setRotatedNodeIds((value) => {
        const next = new Set(value);
        if (next.has(node.id)) next.delete(node.id);
        else next.add(node.id);
        return next;
      });
      setStatus(t("Rotated children for {name}", { name: node.name || node.id }));
      return;
    }
    if (action === "reroot") {
      try {
        const nextNewick = rerootNewickAtNodeId(newick, node.id);
        if (!(await updateActiveTreeNewick(nextNewick, `${treeSource} (rerooted)`, { rooted: true }))) {
          setStatus(t("Rerooting cancelled"));
          return;
        }
        setStatus(t("Rerooted tree at {name}", { name: node.name || node.id }));
      } catch (error) {
        setStatus(t("Could not reroot at {name}: {message}", { name: node.name || node.id, message: t(error.message) }));
        return;
      }
      return;
    }
    if (action === "prune") {
      try {
        const nextNewick = pruneNewickAtNodeId(newick, node.id);
        if (!(await updateActiveTreeNewick(nextNewick, `${treeSource} (pruned)`))) {
          setStatus(t("Pruning cancelled"));
          return;
        }
        setStatus(t("Pruned subtree {name}", { name: node.name || node.id }));
      } catch (error) {
        setStatus(t("Could not prune {name}: {message}", { name: node.name || node.id, message: t(error.message) }));
      }
      return;
    }
    if (action === "create-colored-range") {
      setStyleDialog({
        type: "range",
        node,
        draft: {
          label: defaultColoredRangeLabel(node),
          color: "#d79a27",
          fillOpacity: defaultColoredRangeFillOpacity,
          borderOpacity: defaultColoredRangeBorderOpacity,
          borderWidth: defaultColoredRangeBorderWidth,
          showBorder: true,
          borderColor: "",
          roundedCorner: true,
          showLabel: true,
          edgeAlignedLabel: false,
          labelFontSize: defaultColoredRangeLabelFontSize,
          rangeScope: "clade"
        }
      });
      return;
    }
    if (action === "create-colored-strip") {
      setStyleDialog({
        type: "strip",
        node,
        draft: {
          label: defaultColoredRangeLabel(node),
          ...coloredStripDraftMemoryRef.current
        }
      });
      return;
    }
    if (action?.type === "add-colored-range") {
      addNodeToColoredRange(action.rangeId, node);
      return;
    }
    if (action?.type === "branch-style") {
      setStyleDialog({
        type: "branch",
        node,
        scope: action.scope,
        draft: { color: settings.branchColor, lineStyle: "solid", widthFactor: 1 }
      });
      return;
    }
    if (action?.type === "label-style") {
      const isClade = action.scope === "clade";
      const kind = action.kind || "tip";
      setStyleDialog({
        type: "label",
        node,
        scope: action.scope,
        kind,
        draft: !isClade && kind === "tip"
          ? leafLabelDraftForTip(node, effectiveLabelStyles, settings)
          : {
              color: settings.labelColor,
              background: "",
              text: isClade ? "" : node.name || "",
              bold: false,
              italic: false,
              sizeFactor: 1
            }
      });
      return;
    }
    if (action?.type === "node-style") {
      const isTip = !node.children.length;
      setStyleDialog({
        type: "node",
        node,
        scope: action.scope,
        draft: isTip
          ? {
              shape: settings.leafSymbolShape,
              fillColor: settings.leafSymbolFillColor,
              borderColor: settings.leafSymbolBorderColor,
              borderWidth: settings.leafSymbolBorderWidth,
              size: 4
            }
          : {
              shape: settings.internalSymbolShape,
              fillColor: settings.internalSymbolFillColor,
              borderColor: settings.internalSymbolBorderColor,
              borderWidth: settings.internalSymbolBorderWidth,
              size: 4
            }
      });
      return;
    }
    setStatus(t("{action} editing selected for {name}", { action, name: node.name || node.id }));
  }

  return { handleNodeMenuAction };
}
